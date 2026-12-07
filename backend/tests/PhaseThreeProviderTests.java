package service.ai;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import com.sun.net.httpserver.HttpsConfigurator;
import com.sun.net.httpserver.HttpsServer;
import controller.ApiController;
import exception.AiException;
import repository.SessionRepository;
import repository.StudentFileStore;
import service.AccountService;
import service.OnboardingService;
import service.RequestClassifier;
import util.Json;

import javax.net.ssl.KeyManagerFactory;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManagerFactory;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyStore;
import java.time.Clock;
import java.time.Duration;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

/** Test-only OpenAI-compatible HTTPS fixture and Java transport checks. */
public final class PhaseThreeProviderTests {
    private static final String FIXTURE_KEY = "fixture-only-token";
    private static final char[] STORE_PASSWORD = "local-fixture".toCharArray();
    private static final String DEFAULT_DESCRIPTION = "I built a Java study planner, debugged it with my classmates and helped at a campus hackathon.";
    private static final String ACCOUNT_PASSWORD = "Synthetic-HTTP-Phase3";
    private static final String PROVIDER_PRIVATE_ERROR = "fixture private upstream details";

    public static void main(String[] args) throws Exception {
        boolean serve = args.length == 3 && "--serve".equals(args[0]);
        Path keyStore = Path.of(serve ? args[1] : args[0]);
        SSLContext tls = fixtureTls(keyStore);
        try (Fixture fixture = new Fixture(tls)) {
            if (serve) {
                Files.writeString(Path.of(args[2]), fixture.baseUrl());
                new CountDownLatch(1).await();
                return;
            }
            HttpClient client = HttpClient.newBuilder().sslContext(tls).connectTimeout(Duration.ofSeconds(2)).build();
            AiConfiguration config = AiConfiguration.create(FIXTURE_KEY, fixture.baseUrl(), "fixture-model");
            OpenAiProvider provider = new OpenAiProvider(config, client, Duration.ofSeconds(4));
            verifyTransport(provider, client, config, fixture.baseUrl());
            verifyRequestClassification(provider, client, config, fixture.baseUrl());
            verifySummaryTransport(provider, client, config);
            verifyHttp(provider, keyStore.resolveSibling("students.txt"));
        }
    }

    private static void verifySummaryTransport(OpenAiProvider provider, HttpClient client, AiConfiguration config) throws Exception {
        String[] examples = {"Fictional first response about reusable Java classes.", "Fictional second response about method dispatch."};
        Json.Fields result = Json.parseDocument(provider.summarize("How does Java inheritance work?", examples));
        check(result.array("sourceResponseIds").length == 2 && result.text("overview").contains(examples[0]),
                "HTTPS summary fixture used the submitted anonymous responses");
        try {
            new OpenAiProvider(config, client, Duration.ofMillis(650)).summarize("provider slow body", examples);
            throw new AssertionError("Expected summary timeout");
        } catch (AiException expected) {
            check(expected.getKind() == AiException.Kind.TIMEOUT, "Summary shares the bounded transport");
        }
        AiConfiguration router = AiConfiguration.choose(null, "fixture-router-key", null, null);
        check(router.endpoint().toString().equals("https://openrouter.ai/api/v1/chat/completions")
                && router.model().equals("openai/gpt-4o-mini"), "OpenRouter environment resolves the correct host and model");
        Json.Fields outgoing = Json.parseDocument(SummaryPrompt.requestBody(router, "Question", examples));
        check(outgoing.object("provider").flag("require_parameters") && !outgoing.has("store"),
                "OpenRouter routing requires compatible structured-output parameters");
        try {
            AiConfiguration.choose(null, "fixture-router-key", "https://api.openai.com/v1", null);
            throw new AssertionError("OpenRouter alias accepted an unrelated host");
        } catch (IllegalArgumentException expected) {
            // The backend refuses to send an OpenRouter alias key to another host.
        }
        System.out.println("PASS HTTPS collective wisdom transport and OpenRouter configuration contract (no external call)");
    }

    private static void verifyRequestClassification(OpenAiProvider provider, HttpClient client, AiConfiguration config, String base)
            throws Exception {
        RequestClassifier classifier = new RequestClassifier(provider, Clock.systemUTC(), 8);
        var technical = classifier.classify("technical", DEFAULT_DESCRIPTION);
        check(technical.details().essentialSkills().equals("Java") && technical.details().preferredSkills().equals("OOP"),
                "Request provider returned structured technical skills");
        var ride = classifier.classify("ride", DEFAULT_DESCRIPTION + " ride fixture");
        check(ride.details().companionType().equals("RIDE_SHARING") && ride.details().pickup().equals("UM_MAIN_GATE"),
                "Request provider returned structured public route and window");
        var missingDate = classifier.classify("hackathon", DEFAULT_DESCRIPTION + " hackathon fixture");
        check(missingDate.details().date().isEmpty() && missingDate.details().role().equals("Developer"),
                "Incomplete hackathon stays editable");
        for (String marker : new String[]{"provider malformed", "unsupported category", "missing fields"}) {
            check(classificationFailure(provider, marker).getKind() == AiException.Kind.INVALID_RESPONSE, marker);
        }
        check(classificationFailure(new OpenAiProvider(config, client, Duration.ofMillis(650)), "provider slow body").getKind()
                == AiException.Kind.TIMEOUT, "Request provider timeout");
        AiConfiguration wrong = AiConfiguration.create("wrong-test-token", base, "fixture-model");
        check(classificationFailure(new OpenAiProvider(wrong, client, Duration.ofSeconds(4)), "").getKind()
                == AiException.Kind.UNAVAILABLE, "Request provider rejection");
        System.out.println("PASS HTTPS request classification, structured requirements, incomplete data, malformed results, timeout, and rejection");
    }

    private static AiException classificationFailure(OpenAiProvider provider, String marker) throws Exception {
        try {
            new RequestClassifier(provider, Clock.systemUTC(), 1).classify("fixture-owner", DEFAULT_DESCRIPTION + " " + marker);
        } catch (AiException expected) {
            check(!expected.getMessage().contains(FIXTURE_KEY) && !expected.getMessage().contains(PROVIDER_PRIVATE_ERROR),
                    "Provider details redacted from request classification errors");
            return expected;
        }
        throw new AssertionError("Expected request classification failure");
    }

    public static String validOutput(boolean refined) {
        return """
                {"technicalScore":%d,"academicScore":58,"companionScore":66,"skillTags":["%s","Peer tutoring"],
                 "technicalReason":"%s","academicReason":"Helped peers with coursework.",
                 "companionReason":"Described teamwork at a campus event.",
                 "profileSummary":"Experience summary for the test fixture."}
                """.formatted(refined ? 86 : 72, refined ? "Python" : "Java",
                        refined ? "Described an additional Python project." : "Described a Java project.");
    }

    private static void verifyTransport(OpenAiProvider provider, HttpClient client, AiConfiguration config, String base)
            throws Exception {
        check(AiProfileOutput.parse(provider.analyze(DEFAULT_DESCRIPTION)).getTechnicalScore() == 72,
                "Valid structured HTTPS completion");
        check(AiProfileOutput.parse(provider.analyze(DEFAULT_DESCRIPTION + " I used Python.")).getTechnicalScore() == 86,
                "Refined evidence reached provider");
        check(fails(provider, "provider outage").getKind() == AiException.Kind.UNAVAILABLE, "Provider failed safely");
        check(fails(provider, "provider limit").getKind() == AiException.Kind.UNAVAILABLE, "Rate limiting handled");
        check(fails(provider, "provider refusal").getKind() == AiException.Kind.INVALID_RESPONSE, "Refusal rejected");
        check(fails(provider, "provider oversized").getKind() == AiException.Kind.INVALID_RESPONSE, "Oversized response rejected");
        check(fails(provider, "provider malformed").getKind() == AiException.Kind.INVALID_RESPONSE, "Malformed envelope rejected");
        AiConfiguration wrong = AiConfiguration.create("wrong-test-token", base, "fixture-model");
        check(fails(new OpenAiProvider(wrong, client, Duration.ofSeconds(4)), "").getKind()
                == AiException.Kind.UNAVAILABLE, "Invalid provider key is reported safely");
        OpenAiProvider shortWait = new OpenAiProvider(config, client, Duration.ofMillis(650));
        check(fails(shortWait, "provider slow body").getKind() == AiException.Kind.TIMEOUT,
                "Deadline covers the entire response body");
        System.out.println("PASS configurable HTTPS provider, structured wire contract, invalid key, upstream errors, body limit, and timeout");
    }

    private static AiException fails(OpenAiProvider provider, String marker) throws Exception {
        try {
            provider.analyze(DEFAULT_DESCRIPTION + " " + marker);
        } catch (AiException exception) {
            check(!exception.getMessage().contains(FIXTURE_KEY) && !exception.getMessage().contains(PROVIDER_PRIVATE_ERROR),
                    "Provider details redacted");
            return exception;
        }
        throw new AssertionError("Expected provider failure");
    }

    private static void verifyHttp(OpenAiProvider provider, Path file) throws Exception {
        AccountService accounts = new AccountService(new StudentFileStore(file), 10,
                Pattern.compile(AccountService.DEFAULT_MATRIC_PATTERN));
        accounts.register("Fictional Ada", "LOCAL-11", "Computing", 1, ACCOUNT_PASSWORD, ACCOUNT_PASSWORD);
        accounts.register("Fictional Ben", "LOCAL-12", "Computing", 2, ACCOUNT_PASSWORD, ACCOUNT_PASSWORD);
        OnboardingService onboarding = new OnboardingService(accounts, provider, 10, Clock.systemUTC(),
                Duration.ZERO, Duration.ofMinutes(15));
        SessionRepository sessions = new SessionRepository(10, Duration.ofHours(1), Clock.systemUTC());
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            server.createContext("/", new ApiController(accounts, sessions, onboarding));
            server.start();
            URI root = URI.create("http://127.0.0.1:" + server.getAddress().getPort());
            HttpClient http = HttpClient.newHttpClient();
            String a = call(http, root, "POST", "/api/auth/login", login("LOCAL-11"), null, 200).text("token");
            String b = call(http, root, "POST", "/api/auth/login", login("LOCAL-12"), null, 200).text("token");
            check(call(http, root, "GET", "/api/ai/status", null, null, 200).flag("configured"), "Safe configured status");
            call(http, root, "POST", "/api/profile/analyze", input(DEFAULT_DESCRIPTION), null, 401);
            call(http, root, "POST", "/api/profile/analyze", input("a".repeat(12_001)), a, 400);
            call(http, root, "POST", "/api/profile/analyze", " ".repeat(150_001), a, 413);
            Json.Fields proposal = call(http, root, "POST", "/api/profile/analyze", input(DEFAULT_DESCRIPTION), a, 200);
            String proposalId = proposal.text("proposalId");
            check(proposal.object("profile").object("scores").integer("technical") == 72, "AI output parsed by Java");
            check(!savedProfile(http, root, a).flag("confirmed"), "Analysis does not confirm");
            call(http, root, "POST", "/api/profile/confirm", id(proposalId), b, 404);
            call(http, root, "POST", "/api/profile/confirm", "{\"proposalId\":" + Json.quote(proposalId)
                    + ",\"technicalScore\":100}", a, 400);
            call(http, root, "POST", "/api/profile/confirm", id(proposalId), a, 200);
            check(savedProfile(http, root, a).object("scores").integer("technical") == 72, "Only the server proposal was saved");
            check(!savedProfile(http, root, b).flag("confirmed"), "Other account unchanged");
            call(http, root, "POST", "/api/profile/analyze", input(DEFAULT_DESCRIPTION + " provider outage"), a, 503);
            call(http, root, "POST", "/api/profile/analyze", input(DEFAULT_DESCRIPTION + " provider malformed"), a, 502);
            check(savedProfile(http, root, a).text("source").equals("AI_ESTIMATED"), "Provider failure kept confirmed data");
            Json.Fields manual = call(http, root, "POST", "/api/profile/manual",
                    "{\"technicalLevel\":2,\"academicLevel\":1,\"companionLevel\":0,\"skills\":\"Git\"}", b, 200);
            String manualId = manual.text("proposalId");
            call(http, root, "POST", "/api/profile/discard", id(manualId), b, 200);
            call(http, root, "POST", "/api/profile/confirm", id(manualId), b, 404);
            check(!Files.readString(file).contains(DEFAULT_DESCRIPTION) && !Files.readString(file).contains(proposalId),
                    "TXT excludes raw input and proposals");
            System.out.println("PASS HTTP profile ownership, tamper rejection, explicit save, discard, and safe provider errors");
        } finally {
            server.stop(0);
        }
    }

    private static Json.Fields savedProfile(HttpClient client, URI root, String token) throws Exception {
        return call(client, root, "GET", "/api/profile", null, token, 200).object("capabilityProfile");
    }

    private static Json.Fields call(HttpClient client, URI root, String method, String path, String body, String token,
                                    int expected) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder(root.resolve(path)).timeout(Duration.ofSeconds(10));
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null) request.header("Content-Type", "application/json");
        HttpResponse<String> response = client.send(request.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
        check(response.statusCode() == expected, path + " expected " + expected + ", got " + response.statusCode());
        check(!response.body().contains(FIXTURE_KEY) && !response.body().contains(PROVIDER_PRIVATE_ERROR),
                "HTTP response redacts upstream details");
        return Json.parseDocument(response.body());
    }

    private static String login(String matric) {
        return "{\"matricNumber\":" + Json.quote(matric) + ",\"password\":" + Json.quote(ACCOUNT_PASSWORD) + "}";
    }

    private static String input(String description) { return "{\"description\":" + Json.quote(description) + "}"; }
    private static String id(String id) { return "{\"proposalId\":" + Json.quote(id) + "}"; }

    private static SSLContext fixtureTls(Path path) throws Exception {
        KeyStore store = KeyStore.getInstance("PKCS12");
        try (var input = Files.newInputStream(path)) {
            store.load(input, STORE_PASSWORD);
        }
        KeyManagerFactory keys = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
        keys.init(store, STORE_PASSWORD);
        TrustManagerFactory trust = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        trust.init(store);
        SSLContext tls = SSLContext.getInstance("TLS");
        tls.init(keys.getKeyManagers(), trust.getTrustManagers(), null);
        return tls;
    }

    private static final class Fixture implements AutoCloseable {
        private final HttpsServer server;
        private final ExecutorService executor = Executors.newFixedThreadPool(3);

        private Fixture(SSLContext tls) throws IOException {
            server = HttpsServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.setHttpsConfigurator(new HttpsConfigurator(tls));
            server.setExecutor(executor);
            server.createContext("/v1/chat/completions", Fixture::answer);
            server.start();
        }

        private String baseUrl() {
            return "https://127.0.0.1:" + server.getAddress().getPort() + "/v1";
        }

        @Override public void close() {
            server.stop(0);
            executor.shutdownNow();
        }

        private static void answer(HttpExchange exchange) throws IOException {
            try (exchange) {
                if (!"POST".equals(exchange.getRequestMethod())
                        || !"/v1/chat/completions".equals(exchange.getRequestURI().getPath())
                        || !("Bearer " + FIXTURE_KEY).equals(exchange.getRequestHeaders().getFirst("Authorization"))) {
                    send(exchange, 401, PROVIDER_PRIVATE_ERROR);
                    return;
                }
                String description;
                String schema;
                try {
                    Json.Fields body = Json.parseDocument(new String(exchange.getRequestBody().readNBytes(160_000),
                            StandardCharsets.UTF_8));
                    body.allow("messages", "model", "store", "response_format", "max_completion_tokens");
                    Object[] messages = body.array("messages");
                    if (!body.text("model").equals("fixture-model") || body.flag("store")
                            || !body.object("response_format").text("type").equals("json_schema")
                            || !body.object("response_format").object("json_schema").flag("strict")
                            || messages.length != 2 || !(messages[0] instanceof Json.Fields system)
                            || !(messages[1] instanceof Json.Fields user) || !"system".equals(system.text("role"))
                            || !"user".equals(user.text("role")) || !system.text("content").contains("untrusted evidence")) {
                        send(exchange, 422, PROVIDER_PRIVATE_ERROR);
                        return;
                    }
                    user.allow("role", "content");
                    description = user.text("content");
                    schema = body.object("response_format").object("json_schema").text("name");
                    if (description.contains("LOCAL-11") || description.contains("LOCAL-12")
                            || description.contains(ACCOUNT_PASSWORD)) {
                        send(exchange, 422, PROVIDER_PRIVATE_ERROR);
                        return;
                    }
                } catch (exception.InvalidInputException failure) {
                    send(exchange, 422, PROVIDER_PRIVATE_ERROR);
                    return;
                }
                if (description.contains("provider outage")) send(exchange, 503, PROVIDER_PRIVATE_ERROR);
                else if (description.contains("provider limit")) send(exchange, 429, PROVIDER_PRIVATE_ERROR);
                else if (description.contains("provider malformed")) send(exchange, 200, "{invalid json");
                else if (description.contains("provider oversized")) send(exchange, 200, " ".repeat(65_537));
                else if (description.contains("provider refusal")) {
                    send(exchange, 200, "{\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"content\":null,\"refusal\":\"test refusal\"}}]}");
                } else if (description.contains("provider slow body")) {
                    exchange.sendResponseHeaders(200, 20);
                    exchange.getResponseBody().write(' ');
                    exchange.getResponseBody().flush();
                    try {
                        Thread.sleep(1_500);
                        exchange.getResponseBody().write(" ".repeat(19).getBytes(StandardCharsets.UTF_8));
                    } catch (InterruptedException failure) {
                        Thread.currentThread().interrupt();
                    }
                } else {
                    String output;
                    try {
                        output = switch (schema) {
                            case "retriever_request" -> requestOutput(description);
                            case "retriever_collective_wisdom" -> summaryOutput(description);
                            default -> validOutput(description.contains("Python"));
                        };
                    } catch (exception.InvalidInputException failure) {
                        send(exchange, 422, PROVIDER_PRIVATE_ERROR);
                        return;
                    }
                    send(exchange, 200, "{\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"refusal\":null,\"content\":"
                            + Json.quote(output)
                            + "},\"logprobs\":null}],\"usage\":{\"total_tokens\":100}}");
                }
            }
        }

        private static String summaryOutput(String description) throws exception.InvalidInputException {
            Json.Fields input = Json.parseDocument(description);
            input.allow("question", "responses");
            Object[] responses = input.array("responses");
            String[] refs = new String[responses.length];
            String overview = "";
            for (int i = 0; i < responses.length; i++) {
                if (!(responses[i] instanceof Json.Fields entry)) throw new exception.InvalidInputException("Expected response.");
                entry.allow("ref", "text");
                refs[i] = entry.text("ref");
                if (i == 0) overview = entry.text("text");
            }
            return "{\"title\":\"Collective wisdom from the test fixture\",\"overview\":" + Json.quote(overview)
                    + ",\"keyPoints\":[\"Compare the supplied approaches.\"],\"actionSteps\":[],\"differences\":[],"
                    + "\"limitations\":[\"Fictional responses only.\"],\"sourceResponseIds\":" + util.RequestJson.stringArray(refs) + "}";
        }

        private static String requestOutput(String description) {
            if (description.contains("missing fields")) return "{\"category\":\"TECHNICAL\"}";
            String category = "TECHNICAL", subtype = "", event = "", role = "", date = "", start = "", end = "", pickup = "", destination = "";
            if (description.contains("unsupported category")) category = "SPORT";
            if (description.contains("ride fixture")) {
                category = "COMPANION";
                subtype = "RIDE_SHARING";
                date = "2030-05-20";
                start = "09:00";
                end = "09:30";
                pickup = "UM_MAIN_GATE";
                destination = "UNIVERSITY_LRT";
            } else if (description.contains("hackathon fixture")) {
                category = "COMPANION";
                subtype = "HACKATHON_TEAM";
                event = "Campus Hack Day";
                role = "Developer";
            }
            String tags = subtype.isEmpty() ? "\"Java\"" : "";
            return "{\"category\":" + Json.quote(category) + ",\"title\":\"Java inheritance and polymorphism\","
                    + "\"essentialSkills\":[" + tags + "],\"preferredSkills\":[" + (subtype.isEmpty() ? "\"OOP\"" : "")
                    + "],\"summary\":\"Review the needs of this fictional request.\",\"academicTopic\":\"\",\"computingRelated\":false,"
                    + "\"companionType\":" + Json.quote(subtype) + ",\"eventName\":" + Json.quote(event) + ",\"role\":" + Json.quote(role)
                    + ",\"mode\":\"\",\"date\":" + Json.quote(date) + ",\"startTime\":" + Json.quote(start) + ",\"endTime\":" + Json.quote(end)
                    + ",\"pickup\":" + Json.quote(pickup) + ",\"destination\":" + Json.quote(destination) + "}";
        }

        private static void send(HttpExchange exchange, int status, String response) throws IOException {
            byte[] body = response.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, body.length);
            exchange.getResponseBody().write(body);
        }
    }

    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }
}
