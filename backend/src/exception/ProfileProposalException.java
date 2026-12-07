package exception;

public final class ProfileProposalException extends Exception {
    public enum Kind { NOT_FOUND, EXPIRED, SUPERSEDED }

    private final Kind kind;

    public ProfileProposalException(Kind kind, String message) {
        super(message);
        this.kind = kind;
    }

    public Kind getKind() { return kind; }
}
