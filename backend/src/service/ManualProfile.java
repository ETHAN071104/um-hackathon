package service;

import exception.InvalidInputException;
import model.CapabilityProfile;
import model.ProfileSource;

import java.util.Arrays;

final class ManualProfile {
    private static final int[] SCORES = {10, 30, 50, 70, 90};
    private static final String[] LEVELS = {"little or no evidence provided", "limited exposure", "basic or developing experience",
            "practical experience", "substantial experience"};

    private ManualProfile() {}

    static CapabilityProfile create(int technical, int academic, int companion, String skillText)
            throws InvalidInputException {
        checkLevel(technical);
        checkLevel(academic);
        checkLevel(companion);
        if (skillText == null || skillText.length() > 1_800) {
            throw new InvalidInputException("Supply skill tags using no more than 1,800 characters.");
        }
        String[] skills = new String[CapabilityProfile.MAX_SKILLS];
        int count = 0;
        for (String line : skillText.split("\\R", -1)) {
            if (line.isBlank()) continue;
            if (count == skills.length) throw new InvalidInputException("Enter at most 20 skill tags.");
            skills[count++] = line;
        }
        return new CapabilityProfile(SCORES[technical], SCORES[academic], SCORES[companion], Arrays.copyOf(skills, count),
                false, ProfileSource.MANUAL, new CapabilityProfile.Notes(
                        "Self-assessed technical experience: " + LEVELS[technical] + ".",
                        "Self-assessed academic experience: " + LEVELS[academic] + ".",
                        "Self-assessed collaboration experience: " + LEVELS[companion] + ".",
                        "The student selected experience levels and provided their own skill tags."), null);
    }

    private static void checkLevel(int level) throws InvalidInputException {
        if (level < 0 || level >= SCORES.length) throw new InvalidInputException("Choose an experience level from 0 to 4.");
    }
}
