package model;

public enum CollaborationMode {
    ANY, IN_PERSON, REMOTE;

    public boolean compatibleWith(CollaborationMode other) {
        return this == ANY || other == ANY || this == other;
    }
}
