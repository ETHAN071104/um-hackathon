package repository;

import exception.AuthenticationException;
import exception.RepositoryFullException;
import model.UserSession;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;

public final class SessionRepository {
    private final UserSession[] sessions;
    private int sessionCount;
    private final Clock clock;
    private final Duration lifetime;
    private final SecureRandom random = new SecureRandom();

    public SessionRepository(int capacity, Duration lifetime, Clock clock) {
        if (capacity < 1 || lifetime.isZero() || lifetime.isNegative()) {
            throw new IllegalArgumentException("Session capacity and lifetime must be positive.");
        }
        this.sessions = new UserSession[capacity];
        this.lifetime = lifetime;
        this.clock = clock;
    }

    public synchronized UserSession create(String studentId) throws RepositoryFullException {
        Instant now = clock.instant();
        removeExpired(now);
        if (sessionCount == sessions.length) {
            throw new RepositoryFullException("The session repository is full.");
        }
        byte[] bytes = new byte[32];
        String token;
        do {
            random.nextBytes(bytes);
            token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        } while (indexOf(token) >= 0);
        UserSession session = new UserSession(token, studentId, now, now.plus(lifetime));
        sessions[sessionCount++] = session;
        return session;
    }

    public synchronized UserSession require(String token) throws AuthenticationException {
        return sessions[requireIndex(token)];
    }

    public synchronized void revoke(String token) throws AuthenticationException {
        removeAt(requireIndex(token));
    }

    private int requireIndex(String token) throws AuthenticationException {
        removeExpired(clock.instant());
        int index = indexOf(token);
        if (index < 0) {
            throw new AuthenticationException("Your session is invalid or has expired. Sign in again.");
        }
        return index;
    }

    private void removeExpired(Instant now) {
        int index = 0;
        while (index < sessionCount) {
            if (sessions[index].isExpiredAt(now)) removeAt(index);
            else index++;
        }
    }

    private void removeAt(int index) {
        sessionCount--;
        sessions[index] = sessions[sessionCount];
        sessions[sessionCount] = null;
    }

    private int indexOf(String token) {
        for (int i = 0; i < sessionCount; i++) {
            if (sessions[i].getToken().equals(token)) return i;
        }
        return -1;
    }
}
