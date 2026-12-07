import com.sun.net.httpserver.HttpServer;
import controller.ApiController;
import model.InvitationStatus;
import model.CollaborationPreferences;
import model.RequestCategory;
import model.RequestForm;
import repository.SessionRepository;
import service.LifecyclePolicy;
import service.OnboardingService;
import service.RequestClassifier;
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

public final class PhaseFiveHttpTests {
    private final HttpClient client = HttpClient.newHttpClient();
    private final URI root;

    private PhaseFiveHttpTests(int port) { root = URI.create("http://127.0.0.1:" + port); }

    public static void main(String[] args) throws Exception {
        Path folder = Files.createTempDirectory("retriever-lifecycle-api-");
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            PhaseFiveTests.World world = new PhaseFiveTests.World(folder, new LifecyclePolicy(Duration.ofSeconds(10), 3, 9));
            world.owner();
            String helper = world.helper(2);
            world.owner(3);
            var sessions = new SessionRepository(15, Duration.ofHours(2), world.clock);
            var onboarding = new OnboardingService(world.accounts, null, 10, world.clock, Duration.ZERO, Duration.ofMinutes(15));
            server.createContext("/", new ApiController(world.accounts, sessions, onboarding,
                    new RequestClassifier(null, world.clock, 10), world.requests, world.summaries(PhaseFiveTests.fixture("valid")), world.clock));
            server.start();
            new PhaseFiveHttpTests(server.getAddress().getPort()).verify(world, helper);
        } finally {
            server.stop(0);
            try (var paths = Files.walk(folder)) {
                for (Path path : paths.sorted(Comparator.reverseOrder()).toArray(Path[]::new)) Files.delete(path);
            }
        }
    }

    private void verify(PhaseFiveTests.World world, String helper) throws Exception {
        String owner = login("LOCAL-11");
        String contributor = login("LOCAL-12");
        String stranger = login("LOCAL-13");
        call("GET", "/api/invitations", null, null, 401);
        call("GET", "/api/connections", null, null, 401);
        String requestId = submit(owner, PhaseFiveTests.technical("Java"));
        String request = "/api/requests/" + requestId;
        String invitation = invitation(contributor);
        String invite = "/api/invitations/" + invitation;
        check(call("GET", "/api/invitations/unread-count", null, contributor, 200).integer("unreadCount") == 1, "Unread from committed record");
        check(call("GET", "/api/invitations/unread-count", null, stranger, 200).integer("unreadCount") == 0, "Unread stays private");
        call("POST", invite + "/accept", null, stranger, 404);
        call("POST", invite + "/decline", null, owner, 404);
        call("POST", invite + "/read", null, contributor, 200);
        check(call("GET", "/api/invitations/unread-count", null, contributor, 200).integer("unreadCount") == 0, "Read persisted");
        call("POST", invite + "/response", answer(PhaseFiveTests.FIRST), contributor, 409);
        call("POST", invite + "/accept", null, contributor, 200);
        call("POST", request + "/summary", null, owner, 409);
        call("POST", invite + "/response", answer(PhaseFiveTests.FIRST), stranger, 404);
        String created = call("POST", invite + "/response", answer(PhaseFiveTests.FIRST), contributor, 200).text("id");
        check(call("POST", invite + "/response", answer(PhaseFiveTests.FIRST), contributor, 200).text("id").equals(created), "Same response retry");
        call("POST", invite + "/response", answer(PhaseFiveTests.SECOND), contributor, 409);
        call("POST", request + "/summary", null, stranger, 404);
        call("GET", request + "/responses", null, contributor, 404);
        Json.Fields summary = call("POST", request + "/summary", null, owner, 200);
        check(summary.integer("sourceResponseCount") == 1 && ((String) summary.array("sourceResponseIds")[0]).equals("R1"),
                "Summary uses Java-assigned references");
        Json.Fields state = call("GET", request + "/lifecycle", null, owner, 200);
        check(state.integer("responseCount") == 1 && state.integer("acceptedCount") == 1
                && !raw("GET", request + "/lifecycle", null, owner, 200).contains(helper), "The owner does not receive helper IDs");
        check(call("POST", request + "/resolve", null, owner, 200).text("status").equals("RESOLVED"), "Requester resolves");
        call("POST", request + "/cancel", null, owner, 409);
        System.out.println("PASS authenticated inbox, persisted unread counts, isolated responses, summary, and request resolution");

        String expiring = submit(owner, PhaseFiveTests.technical("Java"));
        invitation = invitation(contributor);
        world.clock.advance(Duration.ofSeconds(10));
        call("POST", "/api/invitations/" + invitation + "/accept", null, contributor, 410);
        check(call("GET", "/api/requests/" + expiring + "/lifecycle", null, owner, 200).integer("expiredCount") == 1, "Expired counted");
        call("POST", "/api/requests/" + expiring + "/cancel", null, owner, 200);
        check(world.life.inbox(helper)[0].invitation().effectiveStatus(world.clock.instant()) == InvitationStatus.EXPIRED,
                "Closed request retains expiration history");
        System.out.println("PASS expired HTTP action and unsuccessful closure");

        world.accounts.saveConfirmedProfile(helper, PhaseFiveTests.profile("Java", "student@example.com"));
        world.accounts.updateCollaboration(helper, new CollaborationPreferences(
                CollaborationPreferences.Hackathon.parse(PhaseFiveTests.DAY, "Developer", "ANY"), null));
        RequestForm hackathon = new RequestForm(RequestCategory.COMPANION, "Synthetic campus Hackathon",
                PhaseFourTests.DESCRIPTION, "Java\nstudent@example.com", "", "", "", false,
                "HACKATHON_TEAM", "Campus event", "Developer", "ANY", PhaseFiveTests.DAY, "", "", "", "");
        String collaboration = submit(owner, hackathon);
        String interest = invitation(contributor);
        call("POST", "/api/invitations/" + interest + "/accept", null, contributor, 200);
        String connection = raw("POST", "/api/requests/" + collaboration + "/connections",
                "{\"invitationId\":" + Json.quote(interest) + "}", owner, 200);
        check(!connection.contains("student@example.com") && connection.contains("[contact omitted]")
                && raw("GET", "/api/connections", null, stranger, 200).equals("[]"),
                "Consent is participant scoped and contact-like skill text remains redacted");
        System.out.println("PASS collaboration views remain participant scoped and redact contact-like skill text");
    }

    private String submit(String token, model.RequestForm form) throws Exception {
        String body = "{\"submissionId\":" + Json.quote(PhaseFourTests.key()) + ",\"details\":" + RequestJson.form(form) + "}";
        return call("POST", "/api/requests", body, token, 201).text("id");
    }

    private String invitation(String token) throws Exception {
        Object[] items = call("GET", "/api/invitations", null, token, 200).array("invitations");
        return ((Json.Fields) items[0]).text("id");
    }

    private String login(String matric) throws Exception {
        return call("POST", "/api/auth/login", "{\"matricNumber\":" + Json.quote(matric) + ",\"password\":"
                + Json.quote(PhaseFourTests.PASSWORD) + "}", null, 200).text("token");
    }

    private static String answer(String text) { return "{\"content\":" + Json.quote(text) + "}"; }

    private Json.Fields call(String method, String path, String json, String token, int expected) throws Exception {
        return Json.parseDocument(raw(method, path, json, token, expected));
    }

    private String raw(String method, String path, String json, String token, int expected) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder(root.resolve(path)).timeout(Duration.ofSeconds(8));
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (json != null) request.header("Content-Type", "application/json");
        var result = client.send(request.method(method, json == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(json)).build(), HttpResponse.BodyHandlers.ofString());
        check(result.statusCode() == expected, method + " " + path + " expected " + expected + ", got " + result.statusCode());
        return result.body();
    }

    private static void check(boolean condition, String message) { PhaseFiveTests.check(condition, message); }
}
