package service.ai;

import exception.AiException;
import exception.InvalidInputException;
import model.CapabilityProfile;
import model.ProfileSource;
import util.Json;

import java.nio.charset.StandardCharsets;

public final class AiProfileOutput {
    private static final int MAX_BYTES = 16_384;

    private AiProfileOutput() {}

    public static CapabilityProfile parse(String json) throws AiException {
        if (json == null || json.length() > MAX_BYTES || json.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) {
            throw invalid();
        }
        try {
            Json.Fields output = Json.parseDocument(json);
            output.allow("technicalScore", "academicScore", "companionScore", "skillTags", "technicalReason",
                    "academicReason", "companionReason", "profileSummary");
            Object[] tags = output.array("skillTags");
            if (tags.length > CapabilityProfile.MAX_SKILLS) throw invalid();
            String[] skills = new String[tags.length];
            for (int i = 0; i < tags.length; i++) {
                if (!(tags[i] instanceof String skill)) throw invalid();
                skills[i] = skill;
            }
            return new CapabilityProfile(output.integer("technicalScore"), output.integer("academicScore"),
                    output.integer("companionScore"), skills, false, ProfileSource.AI_ESTIMATED,
                    new CapabilityProfile.Notes(output.text("technicalReason"), output.text("academicReason"),
                            output.text("companionReason"), output.text("profileSummary")), null);
        } catch (InvalidInputException exception) {
            throw invalid();
        }
    }

    static AiException invalid() {
        return new AiException(AiException.Kind.INVALID_RESPONSE, "AI returned an invalid profile. Try again or use manual onboarding.");
    }
}
