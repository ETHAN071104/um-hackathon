package model;

import exception.InvalidInputException;
import java.time.Instant;

public final class TechnicalRequest extends HelpRequest {
    TechnicalRequest(String id, String owner, RequestForm form, ClassificationSource source, Instant time)
            throws InvalidInputException {
        super(id, owner, form, source, time);
    }

    @Override
    public RequestCategory getCategory() { return RequestCategory.TECHNICAL; }

    @Override
    public boolean meetsCategoryCriteria(Student candidate, boolean fallback) {
        CapabilityProfile profile = candidate.getCapabilityProfile();
        int minimum = fallback ? MatchingPolicy.TECHNICAL_FALLBACK_MIN : MatchingPolicy.TECHNICAL_PRIMARY_MIN;
        return profile.getTechnicalScore() >= minimum && profile.getAcademicScore() >= MatchingPolicy.SECONDARY_MIN
                && relevantSkills(profile.getSkillTags(), false);
    }
}
