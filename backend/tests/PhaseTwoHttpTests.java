import com.sun.net.httpserver.HttpServer;
import controller.ApiController;
import repository.SessionRepository;
import repository.StudentFileStore;
import service.AccountService;
import service.OnboardingService;

import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.util.Comparator;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class PhaseTwoHttpTests {
    private static final Pattern MATRIC = Pattern.compile(AccountService.DEFAULT_MATRIC_PATTERN);
    private static final String PASSWORD = "Synthetic-HTTP-42";
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final URI base;

    private PhaseTwoHttpTests(int port) {
        base = URI.create("http://127.0.0.1:" + port);
    }

    public static void main(String[] args) throws Exception {
        Path directory = Files.createTempDirectory("retriever-http-");
        Path file = directory.resolve("data/students.txt");
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            AccountService accounts = new AccountService(new StudentFileStore(file), 2, MATRIC);
            SessionRepository sessions = new SessionRepository(3, Duration.ofHours(1), Clock.systemUTC());
            OnboardingService onboarding = new OnboardingService(accounts, null, 2, Clock.systemUTC(),
                    OnboardingService.DEFAULT_COOLDOWN, OnboardingService.DEFAULT_LIFETIME);
            server.createContext("/", new ApiController(accounts, sessions, onboarding));
            server.start();
            new PhaseTwoHttpTests(server.getAddress().getPort()).verify(file);
        } finally {
            server.stop(0);
            try (var paths = Files.walk(directory)) {
                for (Path path : paths.sorted(Comparator.reverseOrder()).toArray(Path[]::new)) Files.delete(path);
            }
        }
    }

    private void verify(Path file) throws Exception {
        check(status("GET", "/api/health", null, null, 200).body().contains("\"phase\":1"), "Phase 1 health");
        check(status("GET", "/api/categories", null, null, 200).body().contains("\"COMPANION\""), "Phase 1 categories");
        HttpResponse<String> method = status("POST", "/api/health", null, null, 405);
        check(method.headers().firstValue("Allow").orElseThrow().equals("GET"), "Allowed method");
        status("GET", "/api/unknown", null, null, 404);
        status("GET", "/api/auth/me", null, null, 401);
        status("GET", "/api/profile", null, null, 401);
        status("PATCH", "/api/profile/availability", "{\"available\":true}", null, 401);
        status("POST", "/api/auth/logout", null, null, 401);
        HttpResponse<String> unauthenticated = status("GET", "/api/profile", null, "0".repeat(43), 401);
        check(unauthenticated.headers().firstValue("WWW-Authenticate").orElseThrow().startsWith("Bearer"),
                "Bearer challenge");
        System.out.println("PASS preserved public API and protected routes require authentication");

        status("POST", "/api/auth/register", "{malformed", null, 400);
        status("POST", "/api/auth/login", "{\"matricNumber\":\"DEMO-A\",\"matricNumber\":\"DEMO-B\"}", null, 400);
        status("POST", "/api/auth/login", " ".repeat(8193), null, 413);
        check(client.send(HttpRequest.newBuilder(base.resolve("/api/auth/login"))
                .POST(HttpRequest.BodyPublishers.ofString("{}")).build(), HttpResponse.BodyHandlers.ofString())
                .statusCode() == 415, "Unsupported media type");

        String a = status("POST", "/api/auth/register", data("HTTP-A", "Student A"), null, 201).body();
        String b = status("POST", "/api/auth/register", data("HTTP-B", "Student B"), null, 201).body();
        check(a.contains("\"scores\":null"), "Pending scores are hidden");
        safe(a, false);
        safe(b, false);
        status("POST", "/api/auth/register", data("http-a", "Already Registered"), null, 409);
        status("POST", "/api/auth/register", data("HTTP-C", "Capacity Rejected"), null, 503);
        String incorrect = status("POST", "/api/auth/login", login("HTTP-A", "incorrect"), null, 401).body();
        String missing = status("POST", "/api/auth/login", login("HTTP-X", "incorrect"), null, 401).body();
        check(incorrect.equals(missing), "Unknown and wrong credentials share the same error");
        System.out.println("PASS body limits, safe validation errors, registration, and credential rejection");

        String aLogin = status("POST", "/api/auth/login", login("http-a", PASSWORD), null, 200).body();
        safe(aLogin, true);
        String aToken = field(aLogin, "token");
        String aToken2 = field(status("POST", "/api/auth/login", login("HTTP-A", PASSWORD), null, 200).body(), "token");
        String bToken = field(status("POST", "/api/auth/login", login("HTTP-B", PASSWORD), null, 200).body(), "token");
        check(!aToken.equals(aToken2) && !aToken.equals(bToken), "Separate token per session");
        String snapshot = Files.readString(file);
        check(!snapshot.contains(aToken) && !snapshot.contains(aToken2) && !snapshot.contains(bToken),
                "Sessions stay out of the student snapshot");
        status("POST", "/api/auth/login", login("HTTP-B", PASSWORD), null, 503);

        String bId = field(b, "studentId");
        String query = status("GET", "/api/profile?studentId=" + bId, null, aToken, 200).body();
        check(field(query, "studentId").equals(field(a, "studentId")), "Query cannot override session identity");
        status("GET", "/api/profile/" + bId, null, aToken, 404);
        status("PATCH", "/api/profile", "{\"studentId\":\"" + bId + "\",\"fullName\":\"Forged edit\"}", aToken, 400);
        status("PATCH", "/api/profile", "{\"technicalScore\":100}", aToken, 400);
        String updated = status("PATCH", "/api/profile", "{\"fullName\":\"Student A Updated\"}", aToken, 200).body();
        check(field(updated, "fullName").equals("Student A Updated"), "Own profile edit succeeded");
        check(field(status("GET", "/api/profile", null, bToken, 200).body(), "fullName").equals("Student B"),
                "Other account stayed unchanged");
        safe(status("GET", "/api/auth/me", null, aToken2, 200).body(), false);
        status("POST", "/api/auth/logout", null, aToken, 200);
        status("GET", "/api/auth/me", null, aToken, 401);
        status("GET", "/api/auth/me", null, aToken2, 200);
        status("GET", "/api/auth/me", null, bToken, 200);
        System.out.println("PASS session-scoped authorization, safe responses, and independent logout");

        Path folder = file.getParent();
        Path held = folder.resolveSibling("held");
        String committed = Files.readString(file);
        Files.move(folder, held);
        Files.writeString(folder, "This file blocks directory creation for the test.");
        try {
            status("PATCH", "/api/profile/availability", "{\"available\":true}", aToken2, 500);
            String returned = status("GET", "/api/profile", null, aToken2, 200).body();
            check(returned.contains("\"available\":false"), "Failed persistence did not publish availability");
            check(Files.readString(held.resolve("students.txt")).equals(committed), "Snapshot was preserved");
        } finally {
            Files.delete(folder);
            Files.move(held, folder);
        }
        System.out.println("PASS HTTP write failure returns 500 and preserves the committed account");
    }

    private HttpResponse<String> status(String method, String path, String json, String token, int expected)
            throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(base.resolve(path)).timeout(Duration.ofSeconds(10));
        if (token != null) builder.header("Authorization", "Bearer " + token);
        if (json != null) builder.header("Content-Type", "application/json; charset=utf-8");
        HttpResponse<String> result = client.send(builder.method(method, json == null
                        ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json)).build(),
                HttpResponse.BodyHandlers.ofString());
        check(result.statusCode() == expected, method + " " + path + " expected " + expected
                + " and received " + result.statusCode());
        check(result.headers().firstValue("Content-Type").orElseThrow().equals("application/json; charset=utf-8"),
                "JSON response");
        return result;
    }

    private static String data(String matric, String name) {
        return "{\"fullName\":\"" + name + "\",\"matricNumber\":\"" + matric
                + "\",\"programme\":\"Computing\",\"yearOfStudy\":2,\"password\":\"" + PASSWORD
                + "\",\"passwordConfirmation\":\"" + PASSWORD + "\"}";
    }

    private static String login(String matric, String password) {
        return "{\"matricNumber\":\"" + matric + "\",\"password\":\"" + password + "\"}";
    }

    private static String field(String json, String field) {
        Matcher matcher = Pattern.compile("\"" + field + "\":\"([^\"]+)\"").matcher(json);
        check(matcher.find(), "Expected JSON string field " + field);
        return matcher.group(1);
    }

    private static void safe(String json, boolean tokenAllowed) {
        for (String field : new String[] {"password", "credential", "hash", "salt", "iterations", "passwordConfirmation"}) {
            check(!json.contains("\"" + field + "\""), "Credential metadata leaked");
        }
        check(!json.contains(PASSWORD), "Password leaked");
        if (!tokenAllowed) check(!json.contains("\"token\""), "Token leaked");
    }

    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }
}
