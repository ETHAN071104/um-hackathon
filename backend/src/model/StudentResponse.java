package model;

import exception.InvalidInputException;

import java.time.Instant;

public record StudentResponse(String id, String requestId, String invitationId, String authorId,
                              String content, Instant createdAt) {
    public static final int MAX_LENGTH = 8_000;

    public static String validateContent(String value) throws InvalidInputException {
        String text = RequestForm.text(value, MAX_LENGTH, "Response", true, true);
        if (text.codePoints().filter(Character::isLetterOrDigit).limit(20).count() < 20) {
            throw new InvalidInputException("Include at least 20 letters or digits in your response.");
        }
        return text;
    }
}
