package controller;

import com.sun.net.httpserver.HttpExchange;
import exception.AiException;
import exception.AuthenticationException;
import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.LifecycleException;
import exception.RecordNotFoundException;
import model.CollaborationConnection;
import model.CommittedRequest;
import model.HelpRequest;
import model.Invitation;
import model.InvitationStatus;
import model.MeetingArea;
import model.RequestCategory;
import model.RequestLifecycle;
import model.RequestSummary;
import model.StudentResponse;
import service.AccountService;
import service.RequestLifecycleService;
import service.RequestService;
import service.RequestSummaryService;
import util.Json;
import util.LifecycleJson;
import util.PeerText;
import util.RequestJson;

import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.util.StringJoiner;
import java.util.regex.Pattern;

final class LifecycleController {
    private static final Pattern INVITATION = Pattern.compile("/api/invitations/([0-9a-f-]{36})/(read|accept|decline|withdraw|response)");
    private static final Pattern REQUEST = Pattern.compile("/api/requests/([0-9a-f-]{36})/(lifecycle|invite|rematch|responses|summary|resolve|cancel|connections)");
    private final AccountController auth;
    private final AccountService accounts;
    private final RequestService requests;
    private final RequestSummaryService summaries;
    private final RequestLifecycleService lifecycle;
    private final Clock clock;

    LifecycleController(AccountController auth, AccountService accounts, RequestService requests,
                        RequestSummaryService summaries, Clock clock) {
        this.auth = auth;
        this.accounts = accounts;
        this.requests = requests;
        this.summaries = summaries;
        this.lifecycle = requests.lifecycle();
        this.clock = clock;
    }

    String methods(String path) {
        if (path.equals("/api/invitations") || path.equals("/api/invitations/unread-count")
                || path.equals("/api/contributions") || path.equals("/api/connections")) return "GET";
        if (INVITATION.matcher(path).matches()) return "POST";
        var matched = REQUEST.matcher(path);
        if (!matched.matches()) return null;
        return switch (matched.group(2)) {
            case "lifecycle", "responses" -> "GET";
            case "summary" -> "GET, POST";
            default -> "POST";
        };
    }

    ApiController.Response route(HttpExchange exchange, String path, String method) throws IOException, AuthenticationException,
            RecordNotFoundException, LifecycleException, InvalidInputException, DataPersistenceException, DuplicateRecordException,
            AccountController.RequestBodyException, AiException {
        String actor = auth.studentId(exchange);
        Instant now = clock.instant();
        switch (path) {
            case "/api/invitations/unread-count":
                return ok("{\"unreadCount\":" + lifecycle.unread(actor) + "}");
            case "/api/invitations":
                return ok(inbox(actor, now, false));
            case "/api/contributions":
                return ok(inbox(actor, now, true));
            case "/api/connections":
                return ok(connections(actor));
            default:
                break;
        }

        var invitePath = INVITATION.matcher(path);
        if (invitePath.matches()) {
            String id = invitePath.group(1);
            if (invitePath.group(2).equals("response")) {
                Json.Fields body = AccountController.body(exchange, 100_000);
                body.allow("content");
                return ok(response(lifecycle.respond(actor, id, body.text("content"))));
            }
            RequestLifecycleService.Action action = RequestLifecycleService.Action.valueOf(
                    invitePath.group(2).toUpperCase(java.util.Locale.ROOT));
            return ok(invitation(lifecycle.act(actor, id, action), clock.instant()));
        }

        var requestPath = REQUEST.matcher(path);
        if (!requestPath.matches()) throw new RecordNotFoundException("Request not found.");
        String id = requestPath.group(1);
        return switch (requestPath.group(2)) {
            case "lifecycle" -> ok(ownerView(requests.get(actor, id), now));
            case "invite" -> ok("{\"added\":" + lifecycle.activate(actor, id) + "}");
            case "rematch" -> {
                var added = lifecycle.rematch(actor, id);
                yield ok("{\"added\":" + added.added() + ",\"slotsRemaining\":" + added.slotsRemaining() + "}");
            }
            case "responses" -> ok(responses(requests.get(actor, id).lifecycle()));
            case "summary" -> {
                if (method.equals("POST")) summaries.generate(actor, id);
                yield ok(summary(requests.get(actor, id).lifecycle()));
            }
            case "resolve" -> ok(ownerView(lifecycle.close(actor, id, true), now));
            case "cancel" -> ok(ownerView(lifecycle.close(actor, id, false), now));
            case "connections" -> {
                Json.Fields body = AccountController.body(exchange);
                body.allow("invitationId");
                CollaborationConnection result = lifecycle.connect(actor, id, body.text("invitationId"));
                yield ok(connection(requests.get(actor, id).request(), result, actor));
            }
            default -> throw new RecordNotFoundException("Request not found.");
        };
    }

    private String inbox(String helper, Instant now, boolean contributionsOnly) {
        StringJoiner rows = new StringJoiner(",", "[", "]");
        int unread = 0;
        for (RequestLifecycleService.InvitationView item : lifecycle.inbox(helper)) {
            if (item.invitation().readAt() == null) unread++;
            if (!contributionsOnly || item.response() != null || item.invitation().status() == InvitationStatus.CONNECTED) {
                rows.add(invitation(item, now));
            }
        }
        return "{\"unreadCount\":" + unread + ",\"invitations\":" + rows + "}";
    }

    private static String invitation(RequestLifecycleService.InvitationView view, Instant now) {
        Invitation item = view.invitation();
        HelpRequest request = view.record().request();
        boolean acceptedKnowledge = request.getCategory() != RequestCategory.COMPANION
                && (item.status() == InvitationStatus.ACCEPTED || item.status() == InvitationStatus.RESPONDED);
        String description = acceptedKnowledge ? PeerText.redact(request.getDescription())
                : "Review the requested skills or collaboration details before deciding.";
        return "{\"id\":" + Json.quote(item.id()) + ",\"requestId\":" + Json.quote(request.getRequestId())
                + ",\"title\":" + scrub(request.getTitle()) + ",\"category\":" + Json.quote(request.getCategory().name())
                + ",\"companionType\":" + Json.quote(request.getForm().companionType())
                + ",\"description\":" + Json.quote(description) + ",\"requirements\":" + requirements(request)
                + ",\"createdAt\":" + LifecycleJson.time(item.createdAt()) + ",\"expiresAt\":" + LifecycleJson.time(item.expiresAt())
                + ",\"status\":" + Json.quote(item.effectiveStatus(now).name()) + ",\"readAt\":" + LifecycleJson.time(item.readAt())
                + ",\"requestStatus\":" + Json.quote(request.getStatus().name())
                + ",\"response\":" + (view.response() == null ? "null" : response(view.response())) + "}";
    }

    private static String requirements(HelpRequest request) {
        var form = request.getForm();
        return "{\"essentialSkills\":" + scrub(form.essentialSkills()) + ",\"preferredSkills\":" + scrub(form.preferredSkills())
                + ",\"academicTopic\":" + scrub(form.academicTopic()) + ",\"eventName\":" + scrub(form.eventName())
                + ",\"role\":" + scrub(form.role()) + ",\"mode\":" + Json.quote(form.mode()) + ",\"date\":" + Json.quote(form.date())
                + ",\"pickup\":" + area(form.pickup()) + ",\"destination\":" + area(form.destination())
                + ",\"startTime\":" + Json.quote(form.startTime()) + ",\"endTime\":" + Json.quote(form.endTime()) + "}";
    }

    private String ownerView(CommittedRequest record, Instant now) {
        RequestLifecycle state = record.lifecycle();
        int accepted = 0, pending = 0, declined = 0, expired = 0, inactive = 0, index = 0;
        StringJoiner interests = new StringJoiner(",", "[", "]");
        for (Invitation invite : state.invitations()) {
            switch (invite.effectiveStatus(now)) {
                case ACCEPTED -> {
                    accepted++;
                    if (record.request().getCategory() == RequestCategory.COMPANION) {
                        interests.add("{\"invitationId\":" + Json.quote(invite.id()) + ",\"label\":\"Interested student " + (++index) + "\"}");
                    }
                }
                case RESPONDED, CONNECTED -> accepted++;
                case PENDING -> pending++;
                case DECLINED -> declined++;
                case EXPIRED -> expired++;
                case WITHDRAWN, CANCELLED -> inactive++;
            }
        }
        return "{\"status\":" + Json.quote(record.request().getStatus().name()) + ",\"activated\":" + state.activated()
                + ",\"invitationCount\":" + state.invitationCount() + ",\"acceptedCount\":" + accepted
                + ",\"pendingCount\":" + pending + ",\"declinedCount\":" + declined + ",\"expiredCount\":" + expired
                + ",\"inactiveCount\":" + inactive + ",\"responseCount\":" + state.responseCount()
                + ",\"connectionCount\":" + state.connectionCount()
                + ",\"replacementSlots\":" + lifecycle.replacementSlots(record, now) + ",\"interests\":" + interests
                + ",\"responses\":" + responses(state) + ",\"summary\":" + summary(state) + "}";
    }

    private static String responses(RequestLifecycle state) {
        StringJoiner rows = new StringJoiner(",", "[", "]");
        int index = 0;
        for (StudentResponse item : state.responses()) {
            String row = response(item);
            rows.add("{\"reference\":\"R" + (++index) + "\"," + row.substring(1));
        }
        return rows.toString();
    }

    private static String response(StudentResponse response) {
        return "{\"id\":" + Json.quote(response.id()) + ",\"content\":" + Json.quote(response.content())
                + ",\"createdAt\":" + LifecycleJson.time(response.createdAt()) + "}";
    }

    private static String summary(RequestLifecycle state) {
        RequestSummary summary = state.summary();
        if (summary == null) return "null";
        int count = summary.sourceResponseCount();
        String[] aliases = new String[count];
        for (int i = 0; i < count; i++) aliases[i] = "R" + (i + 1);
        return "{\"id\":" + Json.quote(summary.id()) + ",\"generatedAt\":" + LifecycleJson.time(summary.generatedAt())
                + ",\"source\":\"AI\",\"sourceResponseCount\":" + count + ",\"sourceResponseIds\":" + RequestJson.stringArray(aliases)
                + ",\"outdated\":" + (count < state.responseCount()) + ",\"content\":" + LifecycleJson.content(summary.content()) + "}";
    }

    private String connections(String actor) {
        StringJoiner rows = new StringJoiner(",", "[", "]");
        for (RequestLifecycleService.ConnectionView item : lifecycle.connections(actor)) {
            rows.add(connection(item.request(), item.connection(), actor));
        }
        return rows.toString();
    }

    private String connection(HelpRequest request, CollaborationConnection item, String actor) {
        String peer = item.requesterId().equals(actor) ? item.helperId() : item.requesterId();
        String name;
        try {
            name = accounts.findById(peer).getFullName();
        } catch (RecordNotFoundException missing) {
            name = "Student collaborator";
        }
        var form = request.getForm();
        String[] sharedSkills = item.sharedSkills();
        for (int i = 0; i < sharedSkills.length; i++) sharedSkills[i] = PeerText.redact(sharedSkills[i]);
        return "{\"id\":" + Json.quote(item.id()) + ",\"requestId\":" + Json.quote(request.getRequestId())
                + ",\"title\":" + scrub(request.getTitle()) + ",\"peerName\":" + scrub(name)
                + ",\"companionType\":" + Json.quote(item.type().name()) + ",\"status\":\"CONFIRMED\",\"date\":" + Json.quote(form.date())
                + ",\"createdAt\":" + LifecycleJson.time(item.createdAt()) + ",\"eventName\":" + scrub(form.eventName())
                + ",\"role\":" + scrub(item.role()) + ",\"sharedSkills\":" + RequestJson.stringArray(sharedSkills)
                + ",\"pickup\":" + area(form.pickup()) + ",\"destination\":" + area(form.destination())
                + ",\"startTime\":" + Json.quote(item.startTime()) + ",\"endTime\":" + Json.quote(item.endTime()) + "}";
    }

    private static String area(String code) { return Json.quote(code.isEmpty() ? "" : MeetingArea.valueOf(code).label()); }
    private static String scrub(String text) { return Json.quote(PeerText.redact(text)); }
    private static ApiController.Response ok(String json) { return new ApiController.Response(200, json); }
}
