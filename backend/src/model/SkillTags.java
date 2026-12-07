package model;

import exception.InvalidInputException;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.Locale;
import java.util.regex.Pattern;

public final class SkillTags {
    private static final int MAX_TAGS = 12;
    private static final Pattern SPACE = Pattern.compile("\\s+", Pattern.UNICODE_CHARACTER_CLASS);

    private SkillTags() {}

    public static String normalize(String value) {
        return SPACE.matcher(Normalizer.normalize(value, Normalizer.Form.NFKC)).replaceAll(" ")
                .strip().toLowerCase(Locale.ROOT);
    }

    public static boolean same(String first, String second) {
        return !first.isBlank() && normalize(first).equals(normalize(second));
    }

    public static boolean contains(String[] tags, String target) {
        for (String tag : tags) if (same(tag, target)) return true;
        return false;
    }

    public static String[] parse(String text) throws InvalidInputException {
        if (text.length() > 1100) throw new InvalidInputException("Skill list is too long.");
        String[] tags = new String[MAX_TAGS];
        int count = 0;
        for (String line : text.split("\\R", -1)) {
            String tag = line.strip();
            if (tag.isEmpty()) continue;
            if (count == tags.length || tag.codePointCount(0, tag.length()) > CapabilityProfile.MAX_SKILL_LENGTH
                    || tag.codePoints().anyMatch(Character::isISOControl)) {
                throw new InvalidInputException("Enter up to 12 skill tags of at most 40 characters each.");
            }
            for (int i = 0; i < count; i++) {
                if (same(tags[i], tag)) throw new InvalidInputException("Skill tags must be unique within each list.");
            }
            tags[count++] = tag;
        }
        return Arrays.copyOf(tags, count);
    }
}
