package model;

import java.time.Duration;

public final class MatchingPolicy {
    public static final String VERSION = "retriever-matching-v1";
    public static final int MAX_MATCHES = 3;
    public static final int TECHNICAL_PRIMARY_MIN = 80;
    public static final int TECHNICAL_FALLBACK_MIN = 70;
    public static final int ACADEMIC_PRIMARY_MIN = 80;
    public static final int ACADEMIC_FALLBACK_MIN = 70;
    public static final int SECONDARY_MIN = 40;
    public static final int COMPANION_PRIMARY_MIN = 60;
    public static final Duration HISTORY_WINDOW = Duration.ofDays(7);

    private MatchingPolicy() {}
}
