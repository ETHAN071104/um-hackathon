package model;

import exception.InvalidInputException;

import java.time.Instant;
import java.util.Arrays;

public final class RequestLifecycle {
    public static final int MAX_STORED_INVITATIONS = 30;
    public static final RequestLifecycle UNACTIVATED = new RequestLifecycle(false, new Invitation[0],
            new StudentResponse[0], new CollaborationConnection[0], null);
    private final boolean activated;
    private final Invitation[] invitations;
    private final int invitationCount;
    private final StudentResponse[] responses;
    private final int responseCount;
    private final CollaborationConnection[] connections;
    private final int connectionCount;
    private final RequestSummary summary;

    public RequestLifecycle(boolean activated, Invitation[] invitations, StudentResponse[] responses,
                            CollaborationConnection[] connections, RequestSummary summary) {
        this.activated = activated;
        this.invitations = invitations.clone();
        invitationCount = invitations.length;
        this.responses = responses.clone();
        responseCount = responses.length;
        this.connections = connections.clone();
        connectionCount = connections.length;
        this.summary = summary;
    }

    public boolean activated() { return activated; }
    public Invitation[] invitations() { return invitations.clone(); }
    public StudentResponse[] responses() { return responses.clone(); }
    public CollaborationConnection[] connections() { return connections.clone(); }
    public int invitationCount() { return invitationCount; }
    public int responseCount() { return responseCount; }
    public int connectionCount() { return connectionCount; }
    public RequestSummary summary() { return summary; }

    public Invitation findInvitation(String id) {
        for (Invitation item : invitations) if (item.id().equals(id)) return item;
        return null;
    }

    public Invitation findHelper(String id) {
        for (Invitation item : invitations) if (item.helperId().equals(id)) return item;
        return null;
    }

    public StudentResponse responseTo(String invitationId) {
        for (StudentResponse item : responses) if (item.invitationId().equals(invitationId)) return item;
        return null;
    }

    public CollaborationConnection connectionTo(String invitationId) {
        for (CollaborationConnection item : connections) if (item.invitationId().equals(invitationId)) return item;
        return null;
    }

    public RequestLifecycle append(Invitation[] additions) {
        Invitation[] next = Arrays.copyOf(invitations, invitationCount + additions.length);
        System.arraycopy(additions, 0, next, invitationCount, additions.length);
        return new RequestLifecycle(true, next, responses, connections, summary);
    }

    public RequestLifecycle update(Invitation replacement) {
        Invitation[] next = invitations.clone();
        for (int i = 0; i < invitationCount; i++) {
            if (next[i].id().equals(replacement.id())) {
                next[i] = replacement;
                return new RequestLifecycle(activated, next, responses, connections, summary);
            }
        }
        throw new IllegalArgumentException("Unknown invitation.");
    }

    public RequestLifecycle addResponse(Invitation completed, StudentResponse response) {
        StudentResponse[] next = Arrays.copyOf(responses, responseCount + 1);
        next[responseCount] = response;
        return new RequestLifecycle(activated, update(completed).invitations, next, connections, summary);
    }

    public RequestLifecycle addConnection(Invitation completed, CollaborationConnection connection) {
        CollaborationConnection[] next = Arrays.copyOf(connections, connectionCount + 1);
        next[connectionCount] = connection;
        return new RequestLifecycle(activated, update(completed).invitations, responses, next, summary);
    }

    public RequestLifecycle withSummary(RequestSummary value) {
        return new RequestLifecycle(activated, invitations, responses, connections, value);
    }

    public RequestLifecycle closeOutstanding(Instant now) {
        return changeOutstanding(now, true);
    }

    public RequestLifecycle expireOutstanding(Instant now) {
        return changeOutstanding(now, false);
    }

    private RequestLifecycle changeOutstanding(Instant now, boolean close) {
        Invitation[] next = invitations.clone();
        for (int i = 0; i < invitationCount; i++) next[i] = close ? next[i].close(now) : next[i].expire(now);
        return new RequestLifecycle(activated, next, responses, connections, summary);
    }

    public void validate(HelpRequest request) throws InvalidInputException {
        boolean companion = request.getCategory() == RequestCategory.COMPANION;
        int connectionLimit = companion && ((CompanionRequest) request).getCompanionType() == CompanionType.RIDE_SHARING ? 1 : 3;
        if (invitationCount > MAX_STORED_INVITATIONS || responseCount > 3 || connectionCount > connectionLimit
                || (companion && (responseCount != 0 || summary != null)) || (!companion && connectionCount != 0)
                || (!activated && (invitationCount > 0 || responseCount > 0 || connectionCount > 0 || summary != null))) {
            throw invalid();
        }
        int active = 0;
        for (int i = 0; i < invitationCount; i++) {
            Invitation invite = invitations[i];
            boolean decided = switch (invite.status()) {
                case ACCEPTED, DECLINED, RESPONDED, CONNECTED, WITHDRAWN -> true;
                default -> false;
            };
            if (invite.id().isBlank() || invite.helperId().isBlank() || !invite.requestId().equals(request.getRequestId())
                    || !invite.requesterId().equals(request.getRequesterId()) || invite.helperId().equals(invite.requesterId())
                    || invite.createdAt().isBefore(request.getCreatedAt()) || !invite.createdAt().isBefore(invite.expiresAt())
                    || (decided && invite.respondedAt() == null)
                    || (invite.respondedAt() != null && (invite.respondedAt().isBefore(invite.createdAt())
                    || !invite.respondedAt().isBefore(invite.expiresAt())))
                    || (invite.readAt() != null && invite.readAt().isBefore(invite.createdAt()))) throw invalid();
            for (int j = 0; j < i; j++) {
                if (invitations[j].id().equals(invite.id()) || invitations[j].helperId().equals(invite.helperId())) throw invalid();
            }
            if (invite.status() == InvitationStatus.PENDING || invite.status() == InvitationStatus.ACCEPTED) active++;
            if ((invite.status() == InvitationStatus.RESPONDED) != (responseTo(invite.id()) != null)
                    || (invite.status() == InvitationStatus.CONNECTED) != (connectionTo(invite.id()) != null)) throw invalid();
        }
        if (active + responseCount + connectionCount > 3 || (request.isClosed() && active != 0)
                || (request.getStatus() == RequestStatus.OPEN && invitationCount != 0)
                || (request.getStatus() == RequestStatus.RESOLVED && responseCount + connectionCount == 0)) throw invalid();

        for (int i = 0; i < responseCount; i++) {
            StudentResponse response = responses[i];
            Invitation invite = findInvitation(response.invitationId());
            if (response.id().isBlank() || invite == null || invite.status() != InvitationStatus.RESPONDED
                    || !response.authorId().equals(invite.helperId()) || !response.requestId().equals(request.getRequestId())
                    || response.createdAt().isBefore(invite.respondedAt())) throw invalid();
            StudentResponse.validateContent(response.content());
            for (int j = 0; j < i; j++) {
                if (responses[j].id().equals(response.id()) || responses[j].invitationId().equals(response.invitationId())) throw invalid();
            }
        }
        for (int i = 0; i < connectionCount; i++) {
            CollaborationConnection connection = connections[i];
            Invitation invite = findInvitation(connection.invitationId());
            if (connection.id().isBlank() || invite == null || invite.status() != InvitationStatus.CONNECTED
                    || !connection.helperId().equals(invite.helperId()) || !connection.requesterId().equals(invite.requesterId())
                    || !connection.requestId().equals(request.getRequestId())
                    || connection.type() != ((CompanionRequest) request).getCompanionType()
                    || !connection.helperConsentedAt().equals(invite.respondedAt())
                    || connection.createdAt().isBefore(connection.helperConsentedAt())
                    || connection.sharedSkills().length > CapabilityProfile.MAX_SKILLS) throw invalid();
            if (connection.type() == CompanionType.RIDE_SHARING) {
                CollaborationPreferences.Ride.parse(request.getForm().date(), connection.startTime(), connection.endTime(),
                        request.getForm().pickup(), request.getForm().destination());
                if (connection.startTime().compareTo(request.getForm().startTime()) < 0
                        || connection.endTime().compareTo(request.getForm().endTime()) > 0) throw invalid();
            }
            for (int j = 0; j < i; j++) {
                if (connections[j].id().equals(connection.id()) || connections[j].invitationId().equals(connection.invitationId())) throw invalid();
            }
        }
        if (summary != null) {
            String[] sources = summary.sourceResponseIds();
            if (summary.id().isBlank() || !summary.requestId().equals(request.getRequestId()) || sources.length < 1
                    || sources.length > responseCount) throw invalid();
            for (int i = 0; i < sources.length; i++) {
                if (!sources[i].equals(responses[i].id()) || summary.generatedAt().isBefore(responses[i].createdAt())) throw invalid();
            }
        }
    }

    private static InvalidInputException invalid() { return new InvalidInputException("Invalid request lifecycle record."); }
}
