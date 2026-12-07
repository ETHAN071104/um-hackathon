package exception;

public final class LifecycleException extends Exception {
    public enum Kind { CONFLICT, EXPIRED }

    private final Kind kind;

    public LifecycleException(Kind kind, String message) {
        super(message);
        this.kind = kind;
    }

    public Kind kind() { return kind; }

    public static LifecycleException conflict(String message) {
        return new LifecycleException(Kind.CONFLICT, message);
    }
}
