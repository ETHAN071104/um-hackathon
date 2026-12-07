package controller;

import com.sun.net.httpserver.HttpExchange;
import exception.AiException;
import exception.AuthenticationException;
import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import model.CollaborationPreferences;
import model.CommittedRequest;
import model.HelpRequest;
import model.MatchResult;
import model.MeetingArea;
import model.RequestForm;
import service.AccountService;
import service.RequestClassifier;
import service.RequestService;
import util.Json;
import util.RequestJson;

import java.io.IOException;
import java.util.StringJoiner;
import java.util.regex.Pattern;

final class RequestController {
    private static final Pattern DETAIL = Pattern.compile("/api/requests/([0-9a-f-]{36})(/matches)?");
    private static final int MAX_SUBMISSION_BYTES = 85_000;
    private final AccountController auth;
    private final AccountService accounts;
    private final RequestClassifier classifier;
    private final RequestService requests;

    RequestController(AccountController auth, AccountService accounts, RequestClassifier classifier, RequestService requests) {
        this.auth = auth;
        this.accounts = accounts;
        this.classifier = classifier;
        this.requests = requests;
    }

    String methods(String path) {
        return switch (path) {
            case "/api/requests" -> "GET, POST";
            case "/api/requests/options" -> "GET";
            case "/api/requests/classify" -> "POST";
            case "/api/profile/collaboration" -> "GET, PATCH";
            default -> DETAIL.matcher(path).matches() ? "GET" : null;
        };
    }

    ApiController.Response route(HttpExchange exchange, String path, String method) throws IOException, AuthenticationException,
            InvalidInputException, AiException, RecordNotFoundException, DuplicateRecordException, DataPersistenceException,
            RepositoryFullException, AccountController.RequestBodyException {
        if (path.equals("/api/requests/options")) return ok(options());
        String owner = auth.studentId(exchange);
        switch (path) {
            case "/api/requests/classify" -> {
                Json.Fields body = AccountController.body(exchange, MAX_SUBMISSION_BYTES);
                body.allow("description");
                RequestClassifier.Draft draft = classifier.classify(owner, body.text("description"));
                return ok("{\"draftId\":" + Json.quote(draft.id()) + ",\"expiresAt\":" + Json.quote(draft.expiresAt().toString())
                        + ",\"details\":" + RequestJson.form(draft.details()) + "}");
            }
            case "/api/requests" -> {
                if (method.equals("GET")) {
                    StringJoiner response = new StringJoiner(",", "[", "]");
                    for (CommittedRequest item : requests.list(owner)) response.add(summary(item));
                    return ok(response.toString());
                }
                Json.Fields body = Json.parseDocument(AccountController.bodyText(exchange, MAX_SUBMISSION_BYTES));
                body.allow("submissionId", "draftId", "details");
                RequestService.Commit result = requests.submit(owner, body.text("submissionId"),
                        body.has("draftId") ? body.text("draftId") : "", RequestJson.readForm(body.object("details")));
                return new ApiController.Response(result.created() ? 201 : 200, details(result.record()));
            }
            case "/api/profile/collaboration" -> {
                if (method.equals("GET")) return ok(preferences(accounts.findById(owner).getCollaborationPreferences()));
                Json.Fields body = Json.parseDocument(AccountController.bodyText(exchange, 8192));
                body.allow("hackathon", "ride");
                if (!body.has("hackathon") || !body.has("ride")) throw new InvalidInputException("Provide both collaboration preferences.");
                CollaborationPreferences.Hackathon hackathon = null;
                CollaborationPreferences.Ride ride = null;
                if (body.hasValue("hackathon")) {
                    Json.Fields choice = body.object("hackathon");
                    choice.allow("date", "role", "mode");
                    hackathon = CollaborationPreferences.Hackathon.parse(choice.text("date"), choice.text("role"), choice.text("mode"));
                }
                if (body.hasValue("ride")) {
                    Json.Fields choice = body.object("ride");
                    choice.allow("date", "startTime", "endTime", "pickup", "destination");
                    ride = CollaborationPreferences.Ride.parse(choice.text("date"), choice.text("startTime"),
                            choice.text("endTime"), choice.text("pickup"), choice.text("destination"));
                }
                return ok(preferences(accounts.updateCollaboration(owner, new CollaborationPreferences(hackathon, ride))
                        .getCollaborationPreferences()));
            }
            default -> {
                var matcher = DETAIL.matcher(path);
                if (!matcher.matches()) throw new RecordNotFoundException("Request not found.");
                CommittedRequest record = requests.get(owner, matcher.group(1));
                return ok(matcher.group(2) == null ? details(record) : match(record.match()));
            }
        }
    }

    private static ApiController.Response ok(String json) { return new ApiController.Response(200, json); }

    private static String options() {
        StringJoiner areas = new StringJoiner(",", "[", "]");
        for (MeetingArea area : MeetingArea.values()) {
            areas.add("{\"id\":" + Json.quote(area.name()) + ",\"label\":" + Json.quote(area.label()) + "}");
        }
        return "{\"meetingAreas\":" + areas + ",\"maxDescription\":" + RequestForm.MAX_DESCRIPTION + "}";
    }

    private static String summary(CommittedRequest record) {
        return requestView(record, false);
    }

    private static String details(CommittedRequest record) {
        return requestView(record, true);
    }

    private static String requestView(CommittedRequest record, boolean includeDetails) {
        HelpRequest request = record.request();
        return "{\"id\":" + Json.quote(request.getRequestId()) + ",\"title\":" + Json.quote(request.getTitle())
                + ",\"category\":" + Json.quote(request.getCategory().name()) + ",\"companionType\":" + Json.quote(request.getForm().companionType())
                + ",\"createdAt\":" + Json.quote(request.getCreatedAt().toString()) + ",\"status\":" + Json.quote(request.getStatus().name())
                + ",\"source\":" + Json.quote(request.getSource().name()) + ",\"match\":" + match(record.match())
                + (includeDetails ? ",\"details\":" + RequestJson.form(request.getForm()) : "") + "}";
    }

    private static String match(MatchResult match) {
        MatchResult.Tier[] tiers = match.getSelectedTiers();
        String[] tierNames = new String[tiers.length];
        for (int i = 0; i < tiers.length; i++) tierNames[i] = tiers[i].name();
        return "{\"id\":" + Json.quote(match.getId()) + ",\"matchedAt\":" + Json.quote(match.getMatchedAt().toString())
                + ",\"policyVersion\":" + Json.quote(match.getPolicyVersion()) + ",\"eligibleCount\":"
                + (match.getPrimaryEligible() + match.getFallbackEligible()) + ",\"consideredCount\":" + match.getConsidered()
                + ",\"selectedCount\":" + match.getSelectedCount() + ",\"outcome\":" + Json.quote(match.getOutcome().name())
                + ",\"fallbackUsed\":" + match.usedFallback() + ",\"tiers\":" + RequestJson.stringArray(tierNames)
                + ",\"explanation\":" + Json.quote(match.getExplanation()) + "}";
    }

    private static String preferences(CollaborationPreferences preferences) {
        CollaborationPreferences.Hackathon hackathon = preferences.hackathon();
        CollaborationPreferences.Ride ride = preferences.ride();
        String hack = hackathon == null ? "null" : "{\"date\":" + Json.quote(hackathon.date().toString())
                + ",\"role\":" + Json.quote(hackathon.role()) + ",\"mode\":" + Json.quote(hackathon.mode().name()) + "}";
        String travel = ride == null ? "null" : "{\"date\":" + Json.quote(ride.date().toString())
                + ",\"startTime\":" + Json.quote(ride.from().toString()) + ",\"endTime\":" + Json.quote(ride.until().toString())
                + ",\"pickup\":" + Json.quote(ride.pickup().name()) + ",\"destination\":" + Json.quote(ride.destination().name()) + "}";
        return "{\"hackathon\":" + hack + ",\"ride\":" + travel + "}";
    }
}
