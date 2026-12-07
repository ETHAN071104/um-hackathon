package model;

import exception.InvalidInputException;
import java.time.Instant;

public final class AcademicRequest extends HelpRequest {
    AcademicRequest(String id, String owner, RequestForm form, ClassificationSource source, Instant time)
            throws InvalidInputException {
        super(id, owner, form, source, time);
    }

    @Override
    public RequestCategory getCategory() { return RequestCategory.ACADEMIC; }

    @Override
    public boolean meetsCategoryCriteria(Student candidate, boolean fallback) {
        CapabilityProfile profile = candidate.getCapabilityProfile();
        int minimum = fallback ? MatchingPolicy.ACADEMIC_FALLBACK_MIN : MatchingPolicy.ACADEMIC_PRIMARY_MIN;
        return profile.getAcademicScore() >= minimum
                && (!getForm().computingRelated() || profile.getTechnicalScore() >= MatchingPolicy.SECONDARY_MIN)
                && relevantSkills(profile.getSkillTags(), false);
    }
}
