package controller;

import model.CapabilityProfile;
import model.ProfileProposal;
import util.Json;

import java.util.StringJoiner;

final class CapabilityJson {
    private CapabilityJson() {}

    static String proposal(ProfileProposal proposal) {
        return "{\"proposalId\":" + Json.quote(proposal.id()) + ",\"createdAt\":" + Json.quote(proposal.createdAt().toString())
                + ",\"expiresAt\":" + Json.quote(proposal.expiresAt().toString()) + ",\"profile\":" + profile(proposal.profile()) + "}";
    }

    static String profile(CapabilityProfile profile) {
        StringJoiner tags = new StringJoiner(",", "[", "]");
        for (String tag : profile.getSkillTags()) tags.add(Json.quote(tag));
        String scores = profile.isConfirmed() || profile.getSource().isOnboardingSource()
                ? "{\"technical\":" + profile.getTechnicalScore() + ",\"academic\":" + profile.getAcademicScore()
                    + ",\"companion\":" + profile.getCompanionScore() + "}"
                : "null";
        CapabilityProfile.Notes notes = profile.getNotes();
        String updated = profile.getLastUpdated() == null ? "null" : Json.quote(profile.getLastUpdated().toString());
        return "{\"confirmed\":" + profile.isConfirmed() + ",\"source\":" + Json.quote(profile.getSource().name())
                + ",\"skillTags\":" + tags + ",\"scores\":" + scores + ",\"summary\":" + Json.quote(notes.summary())
                + ",\"reasons\":{\"technical\":" + Json.quote(notes.technicalReason())
                + ",\"academic\":" + Json.quote(notes.academicReason()) + ",\"companion\":" + Json.quote(notes.companionReason())
                + "},\"lastUpdated\":" + updated + "}";
    }
}
