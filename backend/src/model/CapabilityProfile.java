package model;

import exception.InvalidInputException;
import util.Validation;

import java.time.Instant;
import java.util.Arrays;

public final class CapabilityProfile {
    public static final int MAX_SKILLS = 20;
    public static final int MAX_SKILL_LENGTH = 40;
    public static final int MAX_REASON_LENGTH = 400;
    public static final int MAX_SUMMARY_LENGTH = 500;

    public record Notes(String technicalReason, String academicReason, String companionReason, String summary) {
        public static final Notes EMPTY = new Notes("", "", "", "");
    }

    private final int technicalScore;
    private final int academicScore;
    private final int companionScore;
    private final String[] skillTags = new String[MAX_SKILLS];
    private final int skillCount;
    private final boolean confirmed;
    private final ProfileSource source;
    private final Notes notes;
    private final Instant lastUpdated;

    public CapabilityProfile(int technicalScore, int academicScore, int companionScore,
                             String[] skillTags, boolean confirmed) throws InvalidInputException {
        this(technicalScore, academicScore, companionScore, skillTags, confirmed,
                confirmed ? ProfileSource.LEGACY : ProfileSource.PENDING, Notes.EMPTY, null);
    }

    public CapabilityProfile(int technicalScore, int academicScore, int companionScore, String[] skillTags,
                             boolean confirmed, ProfileSource source, Notes notes, Instant lastUpdated)
            throws InvalidInputException {
        if (source == null || notes == null || (confirmed && source == ProfileSource.PENDING)
                || (!confirmed && (source == ProfileSource.DEMO || source == ProfileSource.LEGACY))
                || (!confirmed && lastUpdated != null)
                || (confirmed && source.isOnboardingSource() && lastUpdated == null)
                || (!source.isOnboardingSource() && !Notes.EMPTY.equals(notes))) {
            throw new InvalidInputException("Inconsistent capability profile metadata.");
        }
        this.technicalScore = validateScore(technicalScore, "Technical score");
        this.academicScore = validateScore(academicScore, "Academic score");
        this.companionScore = validateScore(companionScore, "Companion score");
        if (skillTags == null || skillTags.length > MAX_SKILLS) {
            throw new InvalidInputException("Provide an array with at most " + MAX_SKILLS + " skill tags.");
        }
        for (int index = 0; index < skillTags.length; index++) {
            String tag = source.isOnboardingSource()
                    ? singleLine(skillTags[index], MAX_SKILL_LENGTH, "Skill tag")
                    : Validation.requiredText(skillTags[index], "Skill tag");
            if (source.isOnboardingSource()) {
                for (int previous = 0; previous < index; previous++) {
                    if (this.skillTags[previous].equalsIgnoreCase(tag)) {
                        throw new InvalidInputException("Skill tags must be unique.");
                    }
                }
            }
            this.skillTags[index] = tag;
        }
        this.skillCount = skillTags.length;
        this.confirmed = confirmed;
        this.source = source;
        this.notes = source.isOnboardingSource()
                ? new Notes(singleLine(notes.technicalReason(), MAX_REASON_LENGTH, "Technical explanation"),
                        singleLine(notes.academicReason(), MAX_REASON_LENGTH, "Academic explanation"),
                        singleLine(notes.companionReason(), MAX_REASON_LENGTH, "Campus companion explanation"),
                        singleLine(notes.summary(), MAX_SUMMARY_LENGTH, "Profile summary"))
                : notes;
        this.lastUpdated = lastUpdated;
    }

    private static String singleLine(String value, int limit, String field) throws InvalidInputException {
        String text = Validation.requiredText(value, field).strip();
        if (text.codePointCount(0, text.length()) > limit || text.codePoints().anyMatch(character ->
                Character.isISOControl(character) || Character.getType(character) == Character.LINE_SEPARATOR
                        || Character.getType(character) == Character.PARAGRAPH_SEPARATOR)) {
            throw new InvalidInputException(field + " must be a single line of up to " + limit + " characters.");
        }
        return text;
    }

    public CapabilityProfile confirm(Instant time) throws InvalidInputException {
        if (confirmed || !source.isOnboardingSource()) {
            throw new InvalidInputException("Only an onboarding proposal can be confirmed.");
        }
        return new CapabilityProfile(technicalScore, academicScore, companionScore, getSkillTags(), true,
                source, notes, time);
    }

    private static int validateScore(int score, String field) throws InvalidInputException {
        if (score < 0 || score > 100) {
            throw new InvalidInputException(field + " must be between 0 and 100.");
        }
        return score;
    }

    public int getTechnicalScore() { return technicalScore; }
    public int getAcademicScore() { return academicScore; }
    public int getCompanionScore() { return companionScore; }
    public String[] getSkillTags() { return Arrays.copyOf(skillTags, skillCount); }
    public int getSkillCount() { return skillCount; }
    public boolean isConfirmed() { return confirmed; }
    public ProfileSource getSource() { return source; }
    public Notes getNotes() { return notes; }
    public Instant getLastUpdated() { return lastUpdated; }
}
