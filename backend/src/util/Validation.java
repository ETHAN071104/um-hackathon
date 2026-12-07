package util;

import exception.InvalidInputException;

public final class Validation {
    private Validation() {}

    public static String requiredText(String value, String field) throws InvalidInputException {
        if (value == null || value.isBlank()) {
            throw new InvalidInputException(field + " is required.");
        }
        return value;
    }
}
