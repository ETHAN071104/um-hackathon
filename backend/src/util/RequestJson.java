package util;

import exception.InvalidInputException;
import model.RequestCategory;
import model.RequestForm;

import java.util.StringJoiner;

public final class RequestJson {
    private RequestJson() {}

    public static RequestForm readForm(Json.Fields fields) throws InvalidInputException {
        fields.allow("category", "title", "description", "essentialSkills", "preferredSkills", "summary",
                "academicTopic", "computingRelated", "companionType", "eventName", "role", "mode", "date",
                "startTime", "endTime", "pickup", "destination");
        return read(fields, fields.text("description"), text(fields, "essentialSkills"), text(fields, "preferredSkills"));
    }

    public static RequestForm readClassification(Json.Fields fields, String description) throws InvalidInputException {
        fields.allow("category", "title", "essentialSkills", "preferredSkills", "summary",
                "academicTopic", "computingRelated", "companionType", "eventName", "role", "mode", "date",
                "startTime", "endTime", "pickup", "destination");
        // The provider schema requires every key, using empty strings for absent details.
        for (String field : new String[]{"summary", "academicTopic", "companionType", "eventName", "role", "mode",
                "date", "startTime", "endTime", "pickup", "destination"}) fields.text(field);
        fields.flag("computingRelated");
        return read(fields, description, String.join("\n", strings(fields.array("essentialSkills"))),
                String.join("\n", strings(fields.array("preferredSkills")))).validate(false);
    }

    private static RequestForm read(Json.Fields fields, String description, String essential, String preferred)
            throws InvalidInputException {
        RequestCategory category;
        try {
            category = RequestCategory.valueOf(fields.text("category"));
        } catch (IllegalArgumentException failure) {
            throw new InvalidInputException("Choose a valid request category.");
        }
        return new RequestForm(category, fields.text("title"), description, essential, preferred,
                text(fields, "summary"), text(fields, "academicTopic"),
                fields.has("computingRelated") && fields.flag("computingRelated"), text(fields, "companionType"),
                text(fields, "eventName"), text(fields, "role"), text(fields, "mode"), text(fields, "date"),
                text(fields, "startTime"), text(fields, "endTime"), text(fields, "pickup"), text(fields, "destination"));
    }

    private static String text(Json.Fields fields, String field) throws InvalidInputException {
        return fields.has(field) ? fields.text(field) : "";
    }

    public static String[] strings(Object[] values) throws InvalidInputException {
        String[] result = new String[values.length];
        for (int i = 0; i < values.length; i++) {
            if (!(values[i] instanceof String value)) throw new InvalidInputException("Expected a string in the array.");
            result[i] = value;
        }
        return result;
    }

    public static String stringArray(String[] values) {
        StringJoiner json = new StringJoiner(",", "[", "]");
        for (String value : values) json.add(Json.quote(value));
        return json.toString();
    }

    public static String form(RequestForm form) {
        String[] fields = {"category", form.category().name(), "title", form.title(), "description", form.description(),
                "essentialSkills", form.essentialSkills(), "preferredSkills", form.preferredSkills(), "summary", form.summary(),
                "academicTopic", form.academicTopic(), "companionType", form.companionType(), "eventName", form.eventName(),
                "role", form.role(), "mode", form.mode(), "date", form.date(), "startTime", form.startTime(),
                "endTime", form.endTime(), "pickup", form.pickup(), "destination", form.destination()};
        StringJoiner json = new StringJoiner(",", "{", "}");
        for (int i = 0; i < fields.length; i += 2) json.add(Json.quote(fields[i]) + ":" + Json.quote(fields[i + 1]));
        json.add("\"computingRelated\":" + form.computingRelated());
        return json.toString();
    }
}
