package model;

import java.time.Instant;

public record ProfileProposal(String id, String ownerId, CapabilityProfile profile, Instant createdAt,
                              Instant expiresAt) {}
