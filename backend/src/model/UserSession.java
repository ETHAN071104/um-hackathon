package model;

import java.time.Instant;

public final class UserSession {
    private final String token;
    private final String studentId;
    private final Instant createdAt;
    private final Instant expiresAt;

    public UserSession(String token, String studentId, Instant createdAt, Instant expiresAt) {
        this.token = token;
        this.studentId = studentId;
        this.createdAt = createdAt;
        this.expiresAt = expiresAt;
    }

    public String getToken() { return token; }
    public String getStudentId() { return studentId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getExpiresAt() { return expiresAt; }
    public boolean isExpiredAt(Instant now) { return !expiresAt.isAfter(now); }
}
