package model;

import exception.InvalidInputException;
import java.time.Instant;

public final class CompanionRequest extends HelpRequest {
    private final CompanionType type;
    private final CollaborationPreferences.Hackathon hackathon;
    private final CollaborationPreferences.Ride ride;

    CompanionRequest(String id, String owner, RequestForm form, ClassificationSource source, Instant time)
            throws InvalidInputException {
        super(id, owner, form, source, time);
        RequestForm clean = getForm();
        type = CompanionType.valueOf(clean.companionType());
        hackathon = type == CompanionType.HACKATHON_TEAM
                ? CollaborationPreferences.Hackathon.parse(clean.date(), clean.role(), clean.mode()) : null;
        ride = type == CompanionType.RIDE_SHARING
                ? CollaborationPreferences.Ride.parse(clean.date(), clean.startTime(), clean.endTime(), clean.pickup(), clean.destination()) : null;
    }

    public CompanionType getCompanionType() { return type; }

    @Override
    public RequestCategory getCategory() { return RequestCategory.COMPANION; }

    @Override
    public boolean meetsCategoryCriteria(Student candidate, boolean fallback) {
        if (fallback) return false;
        CollaborationPreferences preferences = candidate.getCollaborationPreferences();
        if (type == CompanionType.RIDE_SHARING) return ride.compatibleWith(preferences.ride());
        CapabilityProfile profile = candidate.getCapabilityProfile();
        return profile.getCompanionScore() >= MatchingPolicy.COMPANION_PRIMARY_MIN
                && hackathon.compatibleWith(preferences.hackathon())
                && relevantSkills(profile.getSkillTags(), !hackathon.role().isEmpty());
    }
}
