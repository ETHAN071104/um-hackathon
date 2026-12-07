package model;

import exception.InvalidInputException;
import util.Validation;

import java.time.Instant;

public final class MatchResult {
    public enum Tier { PRIMARY, FALLBACK }
    public enum Outcome { FULL, PARTIAL, NO_MATCH }

    private final String id;
    private final String requestId;
    private final Instant matchedAt;
    private final String policyVersion;
    private final int considered;
    private final int primaryEligible;
    private final int fallbackEligible;
    private final String[] selectedIds;
    private final Tier[] selectedTiers;
    private final int selectedCount;

    public MatchResult(String id, String requestId, Instant matchedAt, String policyVersion, int considered,
                       int primaryEligible, int fallbackEligible, String[] selectedIds, Tier[] selectedTiers)
            throws InvalidInputException {
        this.id = Validation.requiredText(id, "Match result ID");
        this.requestId = Validation.requiredText(requestId, "Request ID");
        this.policyVersion = Validation.requiredText(policyVersion, "Match policy");
        if (matchedAt == null || considered < 0 || primaryEligible < 0 || fallbackEligible < 0
                || primaryEligible > considered || fallbackEligible > considered - primaryEligible
                || selectedIds.length > MatchingPolicy.MAX_MATCHES || selectedIds.length != selectedTiers.length
                || selectedIds.length != Math.min(MatchingPolicy.MAX_MATCHES, primaryEligible + fallbackEligible)) {
            throw new InvalidInputException("Invalid matching result totals.");
        }
        int primaryCount = 0;
        for (int i = 0; i < selectedIds.length; i++) {
            Validation.requiredText(selectedIds[i], "Candidate ID");
            if (selectedTiers[i] == null) throw new InvalidInputException("Candidate tier is required.");
            if (selectedTiers[i] == Tier.PRIMARY) {
                if (i != primaryCount) throw new InvalidInputException("Primary selections must precede fallback.");
                primaryCount++;
            }
            for (int j = 0; j < i; j++) {
                if (selectedIds[j].equals(selectedIds[i])) throw new InvalidInputException("Candidate selected twice.");
            }
        }
        if (primaryCount != Math.min(MatchingPolicy.MAX_MATCHES, primaryEligible)
                || selectedIds.length - primaryCount > fallbackEligible) {
            throw new InvalidInputException("Invalid selection tiers.");
        }
        this.matchedAt = matchedAt;
        this.considered = considered;
        this.primaryEligible = primaryEligible;
        this.fallbackEligible = fallbackEligible;
        this.selectedIds = selectedIds.clone();
        this.selectedTiers = selectedTiers.clone();
        this.selectedCount = selectedIds.length;
    }

    public String getId() { return id; }
    public String getRequestId() { return requestId; }
    public Instant getMatchedAt() { return matchedAt; }
    public String getPolicyVersion() { return policyVersion; }
    public int getConsidered() { return considered; }
    public int getPrimaryEligible() { return primaryEligible; }
    public int getFallbackEligible() { return fallbackEligible; }
    public int getSelectedCount() { return selectedCount; }
    public String[] getSelectedIds() { return selectedIds.clone(); }
    public Tier[] getSelectedTiers() { return selectedTiers.clone(); }

    public boolean includes(String studentId) {
        for (String selected : selectedIds) if (selected.equals(studentId)) return true;
        return false;
    }

    public boolean usedFallback() {
        return selectedCount > 0 && selectedTiers[selectedCount - 1] == Tier.FALLBACK;
    }

    public Outcome getOutcome() {
        if (selectedCount == 0) return Outcome.NO_MATCH;
        return selectedCount == MatchingPolicy.MAX_MATCHES ? Outcome.FULL : Outcome.PARTIAL;
    }

    public String getExplanation() {
        if (selectedCount == 0) return "No available student met the required criteria.";
        if (usedFallback()) return "Primary matches came first. Additional candidates met the essential criteria at the fallback score threshold.";
        return "Selection prioritized students chosen less often recently, with random selection among ties.";
    }
}
