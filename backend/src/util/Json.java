package util;

import exception.InvalidInputException;

public final class Json {
    private Json() {}

    /** Encode one JSON string for the known response shapes. */
    public static String quote(String value) {
        StringBuilder json = new StringBuilder("\"");
        for (int index = 0; index < value.length(); index++) {
            char character = value.charAt(index);
            switch (character) {
                case '"' -> json.append("\\\"");
                case '\\' -> json.append("\\\\");
                case '\b' -> json.append("\\b");
                case '\f' -> json.append("\\f");
                case '\n' -> json.append("\\n");
                case '\r' -> json.append("\\r");
                case '\t' -> json.append("\\t");
                default -> {
                    if (character < 0x20 || Character.isSurrogate(character)) {
                        json.append("\\u").append(Integer.toHexString(character | 0x10000).substring(1));
                    } else {
                        json.append(character);
                    }
                }
            }
        }
        return json.append('"').toString();
    }

    /** Parse the flat objects used by the account API. Values are strings, integers, or booleans. */
    public static Fields parseFields(String json) throws InvalidInputException {
        return new Parser(json, false).parse();
    }

    /** Parse a bounded, nested JSON object such as the external provider envelope. */
    public static Fields parseDocument(String json) throws InvalidInputException {
        return new Parser(json, true).parse();
    }

    public static final class Fields {
        private final String[] names;
        private final Object[] values;
        private int count;

        private Fields(int capacity) {
            names = new String[capacity];
            values = new Object[capacity];
        }

        private void add(String name, Object value) throws InvalidInputException {
            if (find(name) >= 0) throw new InvalidInputException("Duplicate JSON field.");
            if (count == names.length) throw new InvalidInputException("Too many JSON fields.");
            names[count] = name;
            values[count++] = value;
        }

        public void allow(String... allowed) throws InvalidInputException {
            for (int i = 0; i < count; i++) {
                boolean permitted = false;
                for (String field : allowed) {
                    if (names[i].equals(field)) permitted = true;
                }
                if (!permitted) throw new InvalidInputException("Unexpected JSON field.");
            }
        }

        public boolean has(String name) { return find(name) >= 0; }
        public String text(String name) throws InvalidInputException { return require(name, String.class); }
        public int integer(String name) throws InvalidInputException { return require(name, Integer.class); }
        public boolean flag(String name) throws InvalidInputException { return require(name, Boolean.class); }
        public Fields object(String name) throws InvalidInputException { return require(name, Fields.class); }
        public Object[] array(String name) throws InvalidInputException { return require(name, Object[].class).clone(); }
        public boolean hasValue(String name) {
            int index = find(name);
            return index >= 0 && values[index] != null;
        }

        private int find(String name) {
            for (int i = 0; i < count; i++) {
                if (names[i].equals(name)) return i;
            }
            return -1;
        }

        private <T> T require(String name, Class<T> type) throws InvalidInputException {
            int index = find(name);
            if (index < 0 || !type.isInstance(values[index])) {
                throw new InvalidInputException("Missing or invalid field: " + name + ".");
            }
            return type.cast(values[index]);
        }
    }

    private static final class Parser {
        private static final int STRUCTURED_CAPACITY = 64;
        private static final int MAX_DEPTH = 16;
        private final String source;
        private final boolean structured;
        private int index;

        private Parser(String source, boolean structured) {
            this.source = source;
            this.structured = structured;
        }

        private Fields parse() throws InvalidInputException {
            Fields fields = object(0);
            if (peek() != -1) throw malformed();
            return fields;
        }

        private Fields object(int depth) throws InvalidInputException {
            Fields fields = new Fields(structured ? STRUCTURED_CAPACITY : 10);
            take('{');
            if (peek() != '}') {
                do {
                    String name = text();
                    take(':');
                    fields.add(name, value(depth));
                    if (peek() != ',') break;
                    index++;
                } while (true);
            }
            take('}');
            return fields;
        }

        private Object[] array(int depth) throws InvalidInputException {
            Object[] values = new Object[STRUCTURED_CAPACITY];
            int count = 0;
            take('[');
            if (peek() != ']') {
                do {
                    if (count == values.length) throw malformed();
                    values[count++] = value(depth);
                    if (peek() != ',') break;
                    index++;
                } while (true);
            }
            take(']');
            return java.util.Arrays.copyOf(values, count);
        }

        private Object value(int depth) throws InvalidInputException {
            int character = peek();
            if (structured) {
                if (depth >= MAX_DEPTH) throw malformed();
                if (character == '{') return object(depth + 1);
                if (character == '[') return array(depth + 1);
                if (source.startsWith("null", index)) {
                    index += 4;
                    return null;
                }
            }
            if (character == '"') return text();
            if (source.startsWith("true", index)) {
                index += 4;
                return true;
            }
            if (source.startsWith("false", index)) {
                index += 5;
                return false;
            }
            return number();
        }

        private String text() throws InvalidInputException {
            take('"');
            StringBuilder decoded = new StringBuilder();
            while (index < source.length()) {
                char character = source.charAt(index++);
                if (character == '"') return validUnicode(decoded.toString());
                if (character < 0x20) throw malformed();
                decoded.append(character == '\\' ? escape() : character);
            }
            throw malformed();
        }

        private char escape() throws InvalidInputException {
            if (index == source.length()) throw malformed();
            char escaped = source.charAt(index++);
            return switch (escaped) {
                case '"', '\\', '/' -> escaped;
                case 'b' -> '\b';
                case 'f' -> '\f';
                case 'n' -> '\n';
                case 'r' -> '\r';
                case 't' -> '\t';
                case 'u' -> unicodeEscape();
                default -> throw malformed();
            };
        }

        private char unicodeEscape() throws InvalidInputException {
            if (index + 4 > source.length()) throw malformed();
            int value = 0;
            for (int end = index + 4; index < end; index++) {
                char character = source.charAt(index);
                int digit = Character.digit(character, 16);
                if (character > 127 || digit < 0) throw malformed();
                value = value * 16 + digit;
            }
            return (char) value;
        }

        private String validUnicode(String value) throws InvalidInputException {
            for (int i = 0; i < value.length(); i++) {
                char character = value.charAt(i);
                if (!Character.isSurrogate(character)) continue;
                if (i + 1 == value.length() || !Character.isSurrogatePair(character, value.charAt(++i))) {
                    throw malformed();
                }
            }
            return value;
        }

        private Object number() throws InvalidInputException {
            int start = index;
            if (at('-')) index++;
            if (!hasDigit()) throw malformed();
            if (at('0')) {
                index++;
                if (hasDigit()) throw malformed();
            } else {
                while (hasDigit()) index++;
            }
            boolean integer = true;
            if (structured && at('.')) {
                integer = false;
                index++;
                decimalDigits();
            }
            if (structured && (at('e') || at('E'))) {
                integer = false;
                index++;
                if (at('+') || at('-')) index++;
                decimalDigits();
            }
            if (!integer) return NonInteger.INSTANCE;
            try {
                return Integer.parseInt(source.substring(start, index));
            } catch (NumberFormatException exception) {
                if (structured) return NonInteger.INSTANCE;
                throw malformed();
            }
        }

        private void decimalDigits() throws InvalidInputException {
            if (!hasDigit()) throw malformed();
            while (hasDigit()) index++;
        }

        private enum NonInteger { INSTANCE }

        private boolean hasDigit() {
            return index < source.length() && source.charAt(index) >= '0' && source.charAt(index) <= '9';
        }

        private boolean at(char character) { return index < source.length() && source.charAt(index) == character; }

        private int peek() {
            while (at(' ') || at('\t') || at('\n') || at('\r')) index++;
            return index < source.length() ? source.charAt(index) : -1;
        }

        private void take(char expected) throws InvalidInputException {
            if (peek() != expected) throw malformed();
            index++;
        }

        private InvalidInputException malformed() {
            return new InvalidInputException(structured ? "Invalid structured JSON."
                    : "Invalid JSON. Send a flat object with string, integer, or boolean values.");
        }
    }
}
