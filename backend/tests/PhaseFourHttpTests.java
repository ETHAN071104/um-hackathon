import com.sun.net.httpserver.HttpServer;
import controller.ApiController;
import repository.RequestFileStore;
import repository.SessionRepository;
import service.OnboardingService;
import service.RequestClassifier;
import service.RequestService;
import util.Json;
import util.RequestJson;

import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Comparator;

public final class PhaseFourHttpTests {
    private final HttpClient client = HttpClient.newHttpClient();
    private final URI base;

    private PhaseFourHttpTests(int port) { base = URI.create("http://127.0.0.1:" + port); }

    public static void main(String[] args) throws Exception {
        Path folder = Files.createTempDirectory("retriever-request-api-");
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            var accounts = PhaseFourTests.accounts(folder.resolve("students.txt"));
            PhaseFourTests.register(accounts, "LOCAL-11");
            String helperId = PhaseFourTests.helper(accounts, "LOCAL-12");
            var store = new RequestFileStore(folder.resolve("requests.txt"));
            var classifier = new RequestClassifier(PhaseFourTests.fixture(), PhaseFourTests.CLOCK, 10);
            RequestService service = PhaseFourTests.service(accounts, store, classifier, 10);
            var sessions = new SessionRepository(10, Duration.ofHours(2), PhaseFourTests.CLOCK);
            var onboarding = new OnboardingService(accounts, null, 10, PhaseFourTests.CLOCK, Duration.ZERO, Duration.ofMinutes(15));
            server.createContext("/", new ApiController(accounts, sessions, onboarding, classifier, service));
            server.start();
            new PhaseFourHttpTests(server.getAddress().getPort()).verify(folder.resolve("requests.txt"), helperId);
        } finally {
            server.stop(0);
            try (var paths = Files.walk(folder)) {
                for (Path path : paths.sorted(Comparator.reverseOrder()).toArray(Path[]::new)) Files.delete(path);
            }
        }
    }

    private void verify(Path file, String helperId) throws Exception {
        String a = login("LOCAL-11");
        String b = login("LOCAL-12");
        status("GET", "/api/requests", null, null, 401);
        status("POST", "/api/requests", "{}", null, 401);
        status("POST", "/api/requests/classify", "{}", null, 401);
        status("PATCH", "/api/profile/collaboration", "{}", null, 401);
        status("POST", "/api/requests/classify", "{\"description\":\"   \"}", a, 400);
        status("POST", "/api/requests/classify", "{\"description\":" + Json.quote("x".repeat(5001)) + "}", a, 400);
        status("POST", "/api/requests", submit(PhaseFourTests.key(), "", "{\"category\":\"UNKNOWN\",\"title\":\"Invalid\",\"description\":\"Invalid\"}"), a, 400);
        status("POST", "/api/requests", submit(PhaseFourTests.key(), "", "{\"category\":\"COMPANION\",\"title\":\"Ride\",\"description\":\"Need ride\",\"companionType\":\"RIDE_SHARING\"}"), a, 400);
        status("POST", "/api/requests", "{\"requesterId\":\"other\",\"details\":{}}", a, 400);
        check(status("GET", "/api/requests/options", null, null, 200).contains("UNIVERSITY_LRT"), "Public area options");
        System.out.println("PASS authenticated request endpoints, strict input, and public meeting areas");

        String description = "{\"description\":" + Json.quote(PhaseFourTests.DESCRIPTION) + "}";
        Json.Fields interpreted = Json.parseDocument(status("POST", "/api/requests/classify", description, a, 200));
        String draft = interpreted.text("draftId");
        String form = RequestJson.form(RequestJson.readForm(interpreted.object("details")));
        String payload = submit(PhaseFourTests.key(), draft, form);
        status("POST", "/api/requests", payload, b, 404);
        String response = status("POST", "/api/requests", payload, a, 201);
        Json.Fields saved = Json.parseDocument(response);
        String id = saved.text("id");
        check(saved.text("source").equals("AI_ASSISTED") && saved.text("status").equals("MATCHED"), "Committed source and status");
        check(saved.object("match").integer("selectedCount") == 1
                && saved.object("match").text("outcome").equals("PARTIAL"), "Real partial result");
        check(!response.contains(helperId) && !response.contains("LOCAL-12") && !response.contains("selectedIds"), "Candidate identity stays private");
        check(status("POST", "/api/requests", payload, a, 200).equals(response), "Idempotent confirmation");
        String disk = Files.readString(file);
        check(status("GET", "/api/requests/" + id, null, a, 200).equals(response), "Stable detail");
        check(Json.parseDocument(status("GET", "/api/requests/" + id + "/matches", null, a, 200)).integer("selectedCount") == 1,
                "Owned result route");
        status("GET", "/api/requests/" + id, null, b, 404);
        status("GET", "/api/requests/" + id + "/matches", null, b, 404);
        check(status("GET", "/api/requests", null, b, 200).equals("[]"), "Account owns only its own requests");
        check(Files.readString(file).equals(disk), "Read and duplicate request do not affect history");
        System.out.println("PASS ownership, privacy, explicit confirmation, and durable no-op retry");

        status("POST", "/api/requests/classify", "{\"description\":\"A synthetic request with bad AI output\"}", b, 502);
        String manual = submit(PhaseFourTests.key(), "", RequestJson.form(PhaseFourTests.technical("Unlisted skill", "")));
        Json.Fields noMatch = Json.parseDocument(status("POST", "/api/requests", manual, a, 201));
        check(noMatch.text("source").equals("MANUAL") && noMatch.text("status").equals("OPEN")
                && noMatch.object("match").text("outcome").equals("NO_MATCH"), "Manual fallback and zero match are normal");

        status("PATCH", "/api/profile/collaboration", "{\"hackathon\":null,\"ride\":{\"date\":\"2030-05-20\","
                + "\"startTime\":\"09:00\",\"endTime\":\"10:00\",\"pickup\":\"UM_MAIN_GATE\",\"destination\":\"UNIVERSITY_LRT\"}}", b, 200);
        check(status("GET", "/api/profile/collaboration", null, a, 200).equals("{\"hackathon\":null,\"ride\":null}"), "Preferences are account scoped");
        check(Json.parseDocument(status("GET", "/api/profile/collaboration", null, b, 200)).object("ride").text("pickup").equals("UM_MAIN_GATE"),
                "Own preferences visible");
        System.out.println("PASS manual fallback, zero-match response, and isolated collaboration settings");
    }

    private String login(String matric) throws Exception {
        return Json.parseDocument(status("POST", "/api/auth/login", "{\"matricNumber\":" + Json.quote(matric)
                + ",\"password\":" + Json.quote(PhaseFourTests.PASSWORD) + "}", null, 200)).text("token");
    }

    private static String submit(String key, String draft, String form) {
        return "{\"submissionId\":" + Json.quote(key) + ",\"draftId\":" + Json.quote(draft) + ",\"details\":" + form + "}";
    }

    private String status(String method, String path, String body, String token, int expected) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder(base.resolve(path)).timeout(Duration.ofSeconds(10));
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null) request.header("Content-Type", "application/json");
        var result = client.send(request.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
        check(result.statusCode() == expected, method + " " + path + " expected " + expected + ", got " + result.statusCode());
        return result.body();
    }

    private static void check(boolean condition, String message) { PhaseFourTests.check(condition, message); }
}
