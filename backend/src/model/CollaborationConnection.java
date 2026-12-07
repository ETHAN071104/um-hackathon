package model;

import java.time.Instant;

public record CollaborationConnection(String id, String requestId, String invitationId, String requesterId, String helperId,
                                      CompanionType type, Instant helperConsentedAt, Instant createdAt, String role,
                                      String startTime, String endTime, String[] sharedSkills) {
    public CollaborationConnection {
        sharedSkills = sharedSkills.clone();
    }

    @Override public String[] sharedSkills() { return sharedSkills.clone(); }
}
