package util;

import java.util.regex.Pattern;

public final class PeerText {
    private static final Pattern EMAIL = Pattern.compile("(?i)[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}");
    private static final Pattern PHONE = Pattern.compile("(?<![\\w-])\\+?(?:\\d[ .()-]?){8,14}\\d(?![\\w-])");
    private static final Pattern MATRIC = Pattern.compile("(?i)\\bmatric(?:ulation)?(?:\\s+(?:number|id))?\\s*[:#-]\\s*[a-z0-9-]+");

    private PeerText() {}

    public static String redact(String input) {
        String safe = EMAIL.matcher(input).replaceAll("[contact omitted]");
        safe = PHONE.matcher(safe).replaceAll("[contact omitted]");
        return MATRIC.matcher(safe).replaceAll("[identity omitted]");
    }
}
