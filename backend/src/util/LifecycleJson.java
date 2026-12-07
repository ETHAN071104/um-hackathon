package util;

import exception.InvalidInputException;
import model.CollaborationConnection;
import model.CompanionType;
import model.Invitation;
import model.InvitationStatus;
import model.MatchResult;
import model.RequestLifecycle;
import model.RequestSummary;
import model.StudentResponse;

import java.time.Instant;
import java.util.StringJoiner;

public final class LifecycleJson {
    private LifecycleJson() {}

    public static String encode(RequestLifecycle lifecycle) {
        StringJoiner invites = new StringJoiner(",", "[", "]");
        for (Invitation item : lifecycle.invitations()) {
            invites.add("{\"id\":" + Json.quote(item.id()) + ",\"requestId\":" + Json.quote(item.requestId())
                    + ",\"helperId\":" + Json.quote(item.helperId()) + ",\"requesterId\":" + Json.quote(item.requesterId())
                    + ",\"tier\":" + Json.quote(item.tier().name()) + ",\"createdAt\":" + time(item.createdAt())
                    + ",\"expiresAt\":" + time(item.expiresAt()) + ",\"status\":" + Json.quote(item.status().name())
                    + ",\"respondedAt\":" + time(item.respondedAt()) + ",\"readAt\":" + time(item.readAt()) + "}");
        }
        StringJoiner responses = new StringJoiner(",", "[", "]");
        for (StudentResponse item : lifecycle.responses()) {
            responses.add("{\"id\":" + Json.quote(item.id()) + ",\"requestId\":" + Json.quote(item.requestId())
                    + ",\"invitationId\":" + Json.quote(item.invitationId()) + ",\"authorId\":" + Json.quote(item.authorId())
                    + ",\"content\":" + Json.quote(item.content()) + ",\"createdAt\":" + time(item.createdAt()) + "}");
        }
        StringJoiner connections = new StringJoiner(",", "[", "]");
        for (CollaborationConnection item : lifecycle.connections()) {
            connections.add("{\"id\":" + Json.quote(item.id()) + ",\"requestId\":" + Json.quote(item.requestId())
                    + ",\"invitationId\":" + Json.quote(item.invitationId()) + ",\"requesterId\":" + Json.quote(item.requesterId())
                    + ",\"helperId\":" + Json.quote(item.helperId()) + ",\"type\":" + Json.quote(item.type().name())
                    + ",\"helperConsentedAt\":" + time(item.helperConsentedAt()) + ",\"createdAt\":" + time(item.createdAt())
                    + ",\"role\":" + Json.quote(item.role()) + ",\"startTime\":" + Json.quote(item.startTime())
                    + ",\"endTime\":" + Json.quote(item.endTime()) + ",\"sharedSkills\":" + RequestJson.stringArray(item.sharedSkills()) + "}");
        }
        RequestSummary summary = lifecycle.summary();
        String savedSummary = summary == null ? "null" : "{\"id\":" + Json.quote(summary.id())
                + ",\"requestId\":" + Json.quote(summary.requestId()) + ",\"generatedAt\":" + time(summary.generatedAt())
                + ",\"sourceResponseIds\":" + RequestJson.stringArray(summary.sourceResponseIds())
                + ",\"content\":" + content(summary.content()) + "}";
        return "{\"activated\":" + lifecycle.activated() + ",\"invitations\":" + invites + ",\"responses\":" + responses
                + ",\"connections\":" + connections + ",\"summary\":" + savedSummary + "}";
    }

    public static RequestLifecycle decode(Json.Fields fields) throws InvalidInputException {
        fields.allow("activated", "invitations", "responses", "connections", "summary");
        if (!fields.has("summary")) throw new InvalidInputException("Missing stored summary field.");
        Object[] invitations = fields.array("invitations");
        Object[] responses = fields.array("responses");
        Object[] connections = fields.array("connections");
        if (invitations.length > RequestLifecycle.MAX_STORED_INVITATIONS || responses.length > 3 || connections.length > 3) {
            throw new InvalidInputException("Lifecycle record exceeds its capacity.");
        }
        Invitation[] decodedInvites = new Invitation[invitations.length];
        StudentResponse[] decodedResponses = new StudentResponse[responses.length];
        CollaborationConnection[] decodedConnections = new CollaborationConnection[connections.length];
        for (int i = 0; i < invitations.length; i++) {
            Json.Fields item = object(invitations[i]);
            item.allow("id", "requestId", "helperId", "requesterId", "tier", "createdAt", "expiresAt", "status", "respondedAt", "readAt");
            decodedInvites[i] = new Invitation(item.text("id"), item.text("requestId"), item.text("helperId"),
                    item.text("requesterId"), MatchResult.Tier.valueOf(item.text("tier")), instant(item, "createdAt"),
                    instant(item, "expiresAt"), InvitationStatus.valueOf(item.text("status")),
                    optionalInstant(item, "respondedAt"), optionalInstant(item, "readAt"));
        }
        for (int i = 0; i < responses.length; i++) {
            Json.Fields item = object(responses[i]);
            item.allow("id", "requestId", "invitationId", "authorId", "content", "createdAt");
            decodedResponses[i] = new StudentResponse(item.text("id"), item.text("requestId"), item.text("invitationId"),
                    item.text("authorId"), StudentResponse.validateContent(item.text("content")), instant(item, "createdAt"));
        }
        for (int i = 0; i < connections.length; i++) {
            Json.Fields item = object(connections[i]);
            item.allow("id", "requestId", "invitationId", "requesterId", "helperId", "type", "helperConsentedAt", "createdAt",
                    "role", "startTime", "endTime", "sharedSkills");
            decodedConnections[i] = new CollaborationConnection(item.text("id"), item.text("requestId"),
                    item.text("invitationId"), item.text("requesterId"), item.text("helperId"),
                    CompanionType.valueOf(item.text("type")), instant(item, "helperConsentedAt"), instant(item, "createdAt"),
                    item.text("role"), item.text("startTime"), item.text("endTime"), RequestJson.strings(item.array("sharedSkills")));
        }
        RequestSummary summary = null;
        if (fields.hasValue("summary")) {
            Json.Fields item = fields.object("summary");
            item.allow("id", "requestId", "generatedAt", "sourceResponseIds", "content");
            Json.Fields content = item.object("content");
            content.allow("title", "overview", "keyPoints", "actionSteps", "differences", "limitations");
            summary = new RequestSummary(item.text("id"), item.text("requestId"), instant(item, "generatedAt"),
                    RequestJson.strings(item.array("sourceResponseIds")), readContent(content));
        }
        return new RequestLifecycle(fields.flag("activated"), decodedInvites, decodedResponses, decodedConnections, summary);
    }

    public static String content(RequestSummary.Content content) {
        return "{\"title\":" + Json.quote(content.title()) + ",\"overview\":" + Json.quote(content.overview())
                + ",\"keyPoints\":" + RequestJson.stringArray(content.keyPoints()) + ",\"actionSteps\":" + RequestJson.stringArray(content.actionSteps())
                + ",\"differences\":" + RequestJson.stringArray(content.differences()) + ",\"limitations\":" + RequestJson.stringArray(content.limitations()) + "}";
    }

    public static RequestSummary.Content readContent(Json.Fields content) throws InvalidInputException {
        return new RequestSummary.Content(checked(content.text("title"), 120), checked(content.text("overview"), 1200),
                lines(content, "keyPoints"), lines(content, "actionSteps"), lines(content, "differences"), lines(content, "limitations"));
    }

    private static String[] lines(Json.Fields content, String field) throws InvalidInputException {
        String[] lines = RequestJson.strings(content.array(field));
        if (lines.length > 8) throw new InvalidInputException("Too many summary entries.");
        for (int i = 0; i < lines.length; i++) lines[i] = checked(lines[i], 400);
        return lines;
    }

    private static String checked(String value, int max) throws InvalidInputException {
        String text = value.strip();
        if (text.isEmpty() || text.codePointCount(0, text.length()) > max
                || text.codePoints().anyMatch(Character::isISOControl)) throw new InvalidInputException("Invalid summary text.");
        return text;
    }

    private static Json.Fields object(Object value) throws InvalidInputException {
        if (value instanceof Json.Fields object) return object;
        throw new InvalidInputException("Invalid lifecycle item.");
    }

    private static Instant instant(Json.Fields fields, String name) throws InvalidInputException {
        return Instant.parse(fields.text(name));
    }

    private static Instant optionalInstant(Json.Fields fields, String name) throws InvalidInputException {
        if (!fields.has(name)) throw new InvalidInputException("Missing timestamp field.");
        return fields.hasValue(name) ? instant(fields, name) : null;
    }

    public static String time(Instant time) { return time == null ? "null" : Json.quote(time.toString()); }
}
