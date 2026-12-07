package exception;

public final class AiException extends Exception {
    public enum Kind { UNAVAILABLE, TIMEOUT, INVALID_RESPONSE, RATE_LIMITED }

    private final Kind kind;

    public AiException(Kind kind, String message) {
        super(message);
        this.kind = kind;
    }

    public Kind getKind() { return kind; }
}
