package model;

import exception.LifecycleException;

import java.time.Instant;

public record Invitation(String id, String requestId, String helperId, String requesterId, MatchResult.Tier tier,
                         Instant createdAt, Instant expiresAt, InvitationStatus status, Instant respondedAt, Instant readAt) {

    public InvitationStatus effectiveStatus(Instant now) {
        return status == InvitationStatus.PENDING && !now.isBefore(expiresAt) ? InvitationStatus.EXPIRED : status;
    }

    public boolean active(Instant now) {
        return effectiveStatus(now) == InvitationStatus.PENDING || status == InvitationStatus.ACCEPTED;
    }

    public Invitation read(Instant now) {
        return readAt != null ? this : with(effectiveStatus(now), respondedAt, now);
    }

    public Invitation expire(Instant now) {
        return effectiveStatus(now) == status ? this : with(InvitationStatus.EXPIRED, respondedAt, readAt);
    }

    public Invitation decide(boolean accept, Instant now) throws LifecycleException {
        InvitationStatus choice = accept ? InvitationStatus.ACCEPTED : InvitationStatus.DECLINED;
        if (status == choice) return this;
        if (effectiveStatus(now) == InvitationStatus.EXPIRED) {
            throw new LifecycleException(LifecycleException.Kind.EXPIRED, "This invitation has expired.");
        }
        if (status != InvitationStatus.PENDING) throw LifecycleException.conflict("This invitation has already been decided.");
        return with(choice, now, readAt == null ? now : readAt);
    }

    public Invitation complete(InvitationStatus completed) throws LifecycleException {
        if (status != InvitationStatus.ACCEPTED || (completed != InvitationStatus.RESPONDED
                && completed != InvitationStatus.CONNECTED && completed != InvitationStatus.WITHDRAWN)) {
            throw LifecycleException.conflict("This invitation is not accepted or is no longer actionable.");
        }
        return with(completed, respondedAt, readAt);
    }

    public Invitation close(Instant now) {
        return active(now) ? with(InvitationStatus.CANCELLED, respondedAt, readAt) : expire(now);
    }

    private Invitation with(InvitationStatus next, Instant decision, Instant read) {
        return new Invitation(id, requestId, helperId, requesterId, tier, createdAt, expiresAt, next, decision, read);
    }
}
