package service;

import exception.InvalidInputException;
import model.PasswordCredential;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;

public final class PasswordHasher {
    private final SecureRandom random = new SecureRandom();
    private final byte[] missingAccountSalt = new byte[PasswordCredential.SALT_BYTES];

    public PasswordHasher() {
        random.nextBytes(missingAccountSalt);
    }

    public PasswordCredential hash(String password) throws InvalidInputException {
        byte[] salt = new byte[PasswordCredential.SALT_BYTES];
        random.nextBytes(salt);
        int iterations = PasswordCredential.DEFAULT_ITERATIONS;
        byte[] hash = derive(password, salt, iterations);
        try {
            return new PasswordCredential(iterations, salt, hash);
        } finally {
            Arrays.fill(hash, (byte) 0);
        }
    }

    public boolean verify(String password, PasswordCredential credential) {
        byte[] salt = credential == null ? missingAccountSalt : credential.getSalt();
        int iterations = credential == null ? PasswordCredential.DEFAULT_ITERATIONS : credential.getIterations();
        byte[] expected = credential == null ? new byte[PasswordCredential.KEY_BYTES] : credential.getHash();
        byte[] derived = derive(password, salt, iterations);
        try {
            return MessageDigest.isEqual(derived, expected) && credential != null;
        } finally {
            Arrays.fill(derived, (byte) 0);
            Arrays.fill(expected, (byte) 0);
        }
    }

    private byte[] derive(String password, byte[] salt, int iterations) {
        char[] characters = password.toCharArray();
        PBEKeySpec spec = new PBEKeySpec(characters, salt, iterations, PasswordCredential.KEY_BYTES * Byte.SIZE);
        Arrays.fill(characters, '\0');
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Password hashing unavailable.", exception);
        } finally {
            spec.clearPassword();
        }
    }
}
