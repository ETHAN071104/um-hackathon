package model;

import exception.InvalidInputException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;

public record CollaborationPreferences(Hackathon hackathon, Ride ride) {
    public static final CollaborationPreferences NONE = new CollaborationPreferences(null, null);

    public record Hackathon(LocalDate date, String role, CollaborationMode mode) {
        public static Hackathon parse(String date, String role, String mode) throws InvalidInputException {
            String cleanRole = RequestForm.text(role, 80, "Hackathon role", false, false);
            try {
                return new Hackathon(day(date), cleanRole, CollaborationMode.valueOf(mode));
            } catch (IllegalArgumentException | DateTimeParseException failure) {
                throw new InvalidInputException("Choose a valid hackathon date and collaboration mode.");
            }
        }

        public boolean compatibleWith(Hackathon offer) {
            return offer != null && date.equals(offer.date) && mode.compatibleWith(offer.mode)
                    && (role.isEmpty() || SkillTags.same(role, offer.role));
        }
    }

    public record Ride(LocalDate date, LocalTime from, LocalTime until, MeetingArea pickup, MeetingArea destination) {
        public static Ride parse(String date, String from, String until, String pickup, String destination)
                throws InvalidInputException {
            try {
                Ride result = new Ride(day(date), time(from), time(until),
                        MeetingArea.valueOf(pickup), MeetingArea.valueOf(destination));
                if (!result.from.isBefore(result.until) || result.pickup == result.destination) {
                    throw new IllegalArgumentException();
                }
                return result;
            } catch (IllegalArgumentException | DateTimeParseException failure) {
                throw new InvalidInputException("Choose a date, an increasing same-day time window, and different public pickup and destination areas.");
            }
        }

        public boolean compatibleWith(Ride offer) {
            return offer != null && date.equals(offer.date) && pickup == offer.pickup && destination == offer.destination
                    && from.isBefore(offer.until) && offer.from.isBefore(until);
        }
    }

    static LocalDate day(String value) {
        if (!value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) throw new IllegalArgumentException();
        return LocalDate.parse(value);
    }

    static LocalTime time(String value) {
        if (!value.matches("[0-9]{2}:[0-9]{2}")) throw new IllegalArgumentException();
        return LocalTime.parse(value);
    }
}
