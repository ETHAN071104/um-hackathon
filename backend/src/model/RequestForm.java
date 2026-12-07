package model;

import exception.InvalidInputException;
import java.time.format.DateTimeParseException;

public record RequestForm(RequestCategory category, String title, String description, String essentialSkills,
                          String preferredSkills, String summary, String academicTopic, boolean computingRelated,
                          String companionType, String eventName, String role, String mode, String date,
                          String startTime, String endTime, String pickup, String destination) {
    public static final int MAX_DESCRIPTION = 5000;

    public RequestForm validate(boolean complete) throws InvalidInputException {
        if (category == null) throw new InvalidInputException("Choose a valid request category.");
        String name = text(title, 100, "Title", true, false);
        String detail = checkDescription(description);
        String essential = String.join("\n", SkillTags.parse(essentialSkills));
        String preferred = String.join("\n", SkillTags.parse(preferredSkills));
        String overview = text(summary, 300, "Summary", false, false);
        String academic = category == RequestCategory.ACADEMIC
                ? text(academicTopic, 100, "Academic topic", complete, false) : "";
        boolean computing = category == RequestCategory.ACADEMIC && computingRelated;
        String type = category == RequestCategory.COMPANION ? companionType : "";
        String event = "", requiredRole = "", collaboration = "", day = "", from = "", until = "", origin = "", target = "";

        if (category == RequestCategory.COMPANION) {
            if (type.equals(CompanionType.HACKATHON_TEAM.name())) {
                event = text(eventName, 100, "Hackathon event", complete, false);
                requiredRole = text(role, 80, "Required role", false, false);
                day = text(date, 10, "Event date", complete, false);
                collaboration = mode.isBlank() ? CollaborationMode.ANY.name() : mode;
                if (complete || !day.isBlank()) CollaborationPreferences.Hackathon.parse(day, requiredRole, collaboration);
                else if (!collaboration.equals("ANY") && !collaboration.equals("IN_PERSON") && !collaboration.equals("REMOTE")) {
                    throw new InvalidInputException("Choose a valid collaboration mode.");
                }
            } else if (type.equals(CompanionType.RIDE_SHARING.name())) {
                day = text(date, 10, "Ride date", complete, false);
                from = text(startTime, 5, "Start time", complete, false);
                until = text(endTime, 5, "End time", complete, false);
                origin = text(pickup, 40, "Pickup area", complete, false);
                target = text(destination, 40, "Destination", complete, false);
                validateRideFields(day, from, until, origin, target);
                essential = "";
                preferred = "";
            } else if (complete || !type.isEmpty()) {
                throw new InvalidInputException("Choose Hackathon Team or Ride Sharing.");
            }
        }

        if (complete && !type.equals(CompanionType.RIDE_SHARING.name())
                && essential.isEmpty() && preferred.isEmpty() && requiredRole.isEmpty()) {
            throw new InvalidInputException("Add at least one relevant skill tag or, for a hackathon, a required role.");
        }
        return new RequestForm(category, name, detail, essential, preferred, overview, academic, computing,
                type, event, requiredRole, collaboration, day, from, until, origin, target);
    }

    private static void validateRideFields(String date, String from, String until, String pickup, String destination)
            throws InvalidInputException {
        try {
            if (!date.isEmpty()) CollaborationPreferences.day(date);
            var start = from.isEmpty() ? null : CollaborationPreferences.time(from);
            var end = until.isEmpty() ? null : CollaborationPreferences.time(until);
            if (start != null && end != null && !start.isBefore(end)) throw new IllegalArgumentException();
            if (!pickup.isEmpty()) MeetingArea.valueOf(pickup);
            if (!destination.isEmpty()) MeetingArea.valueOf(destination);
            if (!pickup.isEmpty() && pickup.equals(destination)) throw new IllegalArgumentException();
        } catch (IllegalArgumentException | DateTimeParseException failure) {
            throw new InvalidInputException("Choose a valid ride date, an increasing same-day window, and different public meeting areas.");
        }
    }


    public static String checkDescription(String value) throws InvalidInputException {
        if (value != null && value.codePointCount(0, value.length()) > MAX_DESCRIPTION) {
            throw new InvalidInputException("Description must use at most " + MAX_DESCRIPTION + " characters.");
        }
        return text(value, MAX_DESCRIPTION, "Description", true, true);
    }

    static String text(String value, int max, String field, boolean required, boolean multiline)
            throws InvalidInputException {
        String clean = value == null ? "" : value.strip();
        if ((required && clean.isEmpty()) || clean.codePointCount(0, clean.length()) > max
                || clean.codePoints().anyMatch(character -> Character.isISOControl(character)
                        && (!multiline || character != '\n' && character != '\r' && character != '\t'))) {
            throw new InvalidInputException(field + " must use at most " + max + " characters" + (required ? " and is required." : "."));
        }
        return clean;
    }
}
