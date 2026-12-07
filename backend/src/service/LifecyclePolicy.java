package service;

import model.RequestLifecycle;

import java.time.Duration;

public record LifecyclePolicy(Duration invitationLifetime, int maxActivePerHelper, int maxAttempts) {
    public static final LifecyclePolicy DEFAULT = new LifecyclePolicy(Duration.ofHours(24), 3, 9);

    public LifecyclePolicy {
        if (invitationLifetime.isNegative() || invitationLifetime.isZero() || maxActivePerHelper < 1
                || maxActivePerHelper > 30 || maxAttempts < 3 || maxAttempts > RequestLifecycle.MAX_STORED_INVITATIONS) {
            throw new IllegalArgumentException("Invalid invitation lifetime, workload cap, or attempt limit.");
        }
    }

    public static LifecyclePolicy fromEnvironment() {
        return new LifecyclePolicy(Duration.ofSeconds(setting("RETRIEVER_INVITATION_SECONDS", 86_400, 604_800)),
                setting("RETRIEVER_MAX_ACTIVE_INVITATIONS", 3, 30),
                setting("RETRIEVER_MAX_INVITATION_ATTEMPTS", 9, 30));
    }

    private static int setting(String name, int fallback, int maximum) {
        try {
            String raw = System.getenv(name);
            int value = raw == null ? fallback : Integer.parseInt(raw);
            if (value >= 1 && value <= maximum) return value;
        } catch (NumberFormatException ignored) {
            // Settings are reported without echoing auxiliary environment values.
        }
        throw new IllegalArgumentException("Choose a valid value for " + name + ".");
    }
}
