package model;

public enum ProfileSource {
    PENDING,
    AI_ESTIMATED,
    MANUAL,
    DEMO,
    LEGACY;

    public boolean isOnboardingSource() {
        return this == AI_ESTIMATED || this == MANUAL;
    }
}
