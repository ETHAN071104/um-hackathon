package model;

import exception.InvalidInputException;

public final class PasswordCredential {
    public static final String VERSION = "pbkdf2-sha256-v1";
    public static final int SALT_BYTES = 16;
    public static final int KEY_BYTES = 32;
    public static final int DEFAULT_ITERATIONS = 600_000;

    private final int iterations;
    private final byte[] salt;
    private final byte[] hash;

    public PasswordCredential(int iterations, byte[] salt, byte[] hash) throws InvalidInputException {
        if (iterations < DEFAULT_ITERATIONS || iterations > 2_000_000
                || salt.length != SALT_BYTES || hash.length != KEY_BYTES) {
            throw new InvalidInputException("Invalid password credential parameters.");
        }
        this.iterations = iterations;
        this.salt = salt.clone();
        this.hash = hash.clone();
    }

    public int getIterations() { return iterations; }
    public byte[] getSalt() { return salt.clone(); }
    public byte[] getHash() { return hash.clone(); }
}
