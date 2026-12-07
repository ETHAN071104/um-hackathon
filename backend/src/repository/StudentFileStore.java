package repository;

import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.RepositoryFullException;
import model.CapabilityProfile;
import model.CollaborationPreferences;
import model.PasswordCredential;
import model.ProfileSource;
import model.Student;

import java.io.BufferedReader;
import java.io.IOException;
import java.nio.channels.FileChannel;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.Base64;

public final class StudentFileStore {
    private static final String HEADER = "retriever-students-v4";

    private final SnapshotFile file;

    public StudentFileStore(Path path) {
        this.file = new SnapshotFile(path);
    }

    /** The returned channel owns the file lock until it is closed. */
    public FileChannel acquireOwnership() throws DataPersistenceException {
        return file.acquireOwnership();
    }

    public synchronized StudentRepository load(int capacity) throws DataPersistenceException, InvalidInputException {
        StudentRepository repository = new StudentRepository(capacity);
        try (BufferedReader reader = file.read()) {
            String header = reader.readLine();
            if (header == null) return repository;
            int requiredFields = switch (header) {
                case "retriever-students-v1" -> 10;
                case "retriever-students-v2" -> 15;
                case "retriever-students-v3" -> 21;
                case HEADER -> 29;
                default -> throw new DataPersistenceException("Invalid student file header on line 1.", null);
            };

            int lineNumber = 1;
            String line;
            while ((line = reader.readLine()) != null) {
                lineNumber++;
                try {
                    repository.add(decodeRecord(line, requiredFields));
                } catch (InvalidInputException | DuplicateRecordException | RepositoryFullException exception) {
                    throw new DataPersistenceException("Student file line " + lineNumber + ": "
                            + exception.getMessage(), exception);
                }
            }
            return repository;
        } catch (NoSuchFileException exception) {
            return repository;
        } catch (IOException exception) {
            throw new DataPersistenceException("Could not read the student file.", exception);
        }
    }

    public synchronized void save(StudentRepository repository) throws DataPersistenceException {
        Student[] snapshot = repository.getAll();
        file.replace(writer -> {
            writer.write(HEADER);
            writer.newLine();
            for (Student student : snapshot) {
                writer.write(encodeRecord(student));
                writer.newLine();
            }
        });
    }

    private static String encodeRecord(Student student) {
        CapabilityProfile profile = student.getCapabilityProfile();
        String fields = String.join("\t",
                escape(student.getStudentId()), escape(student.getMatricNumber()), escape(student.getFullName()),
                Integer.toString(student.getYearOfStudy()), escape(student.getProgramme()),
                Boolean.toString(student.isAvailable()), Integer.toString(profile.getTechnicalScore()),
                Integer.toString(profile.getAcademicScore()), Integer.toString(profile.getCompanionScore()),
                Boolean.toString(profile.isConfirmed()));
        StringBuilder record = new StringBuilder(fields);
        PasswordCredential credential = student.getCredential();
        if (credential == null) {
            record.append("\t\t\t\t");
        } else {
            record.append('\t').append(PasswordCredential.VERSION).append('\t').append(credential.getIterations())
                    .append('\t').append(Base64.getEncoder().encodeToString(credential.getSalt()))
                    .append('\t').append(Base64.getEncoder().encodeToString(credential.getHash()));
        }
        record.append('\t').append(student.isDemo());
        CapabilityProfile.Notes notes = profile.getNotes();
        record.append('\t').append(profile.getSource().name()).append('\t');
        if (profile.getLastUpdated() != null) record.append(profile.getLastUpdated());
        record.append('\t').append(escape(notes.technicalReason())).append('\t').append(escape(notes.academicReason()))
                .append('\t').append(escape(notes.companionReason())).append('\t').append(escape(notes.summary()));
        CollaborationPreferences preferences = student.getCollaborationPreferences();
        CollaborationPreferences.Hackathon hackathon = preferences.hackathon();
        if (hackathon == null) record.append("\t\t\t");
        else record.append('\t').append(hackathon.date()).append('\t').append(escape(hackathon.role()))
                .append('\t').append(hackathon.mode());
        CollaborationPreferences.Ride ride = preferences.ride();
        if (ride == null) record.append("\t\t\t\t\t");
        else record.append('\t').append(ride.date()).append('\t').append(ride.from()).append('\t').append(ride.until())
                .append('\t').append(ride.pickup()).append('\t').append(ride.destination());
        for (String tag : profile.getSkillTags()) {
            record.append('\t').append(escape(tag));
        }
        return record.toString();
    }

    private static Student decodeRecord(String line, int requiredFields) throws InvalidInputException {
        String[] fields = line.split("\t", -1);
        if (fields.length < requiredFields || fields.length > requiredFields + CapabilityProfile.MAX_SKILLS) {
            throw new InvalidInputException("Unexpected number of fields.");
        }
        String[] tags = new String[fields.length - requiredFields];
        for (int index = 0; index < tags.length; index++) {
            tags[index] = unescape(fields[requiredFields + index]);
        }
        boolean hasAccountFields = requiredFields >= 15;
        boolean demo = hasAccountFields && parseBoolean(fields[14], "Demo");
        boolean confirmed = parseBoolean(fields[9], "Confirmed");
        ProfileSource source = confirmed ? (demo ? ProfileSource.DEMO : ProfileSource.LEGACY) : ProfileSource.PENDING;
        Instant updated = null;
        CapabilityProfile.Notes notes = CapabilityProfile.Notes.EMPTY;
        if (requiredFields >= 21) {
            try {
                source = ProfileSource.valueOf(fields[15]);
                if (!fields[16].isEmpty()) updated = Instant.parse(fields[16]);
            } catch (IllegalArgumentException | DateTimeParseException exception) {
                throw new InvalidInputException("Invalid profile source or timestamp.");
            }
            notes = new CapabilityProfile.Notes(unescape(fields[17]), unescape(fields[18]),
                    unescape(fields[19]), unescape(fields[20]));
            if (!confirmed && source.isOnboardingSource()) {
                throw new InvalidInputException("Snapshot contains an unconfirmed onboarding proposal.");
            }
        }
        CapabilityProfile profile = new CapabilityProfile(
                parseInteger(fields[6], "Technical score"), parseInteger(fields[7], "Academic score"),
                parseInteger(fields[8], "Companion score"), tags, confirmed, source, notes, updated);
        return new Student(unescape(fields[0]), unescape(fields[1]), unescape(fields[2]),
                parseInteger(fields[3], "Year of study"), unescape(fields[4]), profile,
                parseBoolean(fields[5], "Available"), hasAccountFields ? decodeCredential(fields) : null, demo,
                requiredFields == 29 ? decodePreferences(fields) : CollaborationPreferences.NONE);
    }

    private static CollaborationPreferences decodePreferences(String[] fields) throws InvalidInputException {
        CollaborationPreferences.Hackathon hackathon = null;
        CollaborationPreferences.Ride ride = null;
        if (!(fields[21].isEmpty() && fields[22].isEmpty() && fields[23].isEmpty())) {
            hackathon = CollaborationPreferences.Hackathon.parse(fields[21], unescape(fields[22]), fields[23]);
        }
        if (!(fields[24].isEmpty() && fields[25].isEmpty() && fields[26].isEmpty()
                && fields[27].isEmpty() && fields[28].isEmpty())) {
            ride = CollaborationPreferences.Ride.parse(fields[24], fields[25], fields[26], fields[27], fields[28]);
        }
        return new CollaborationPreferences(hackathon, ride);
    }

    private static PasswordCredential decodeCredential(String[] fields) throws InvalidInputException {
        if (fields[10].isEmpty() && fields[11].isEmpty() && fields[12].isEmpty() && fields[13].isEmpty()) {
            return null;
        }
        if (!PasswordCredential.VERSION.equals(fields[10])) {
            throw new InvalidInputException("Unsupported password credential version.");
        }
        try {
            return new PasswordCredential(parseInteger(fields[11], "Password iteration count"),
                    Base64.getDecoder().decode(fields[12]), Base64.getDecoder().decode(fields[13]));
        } catch (IllegalArgumentException exception) {
            throw new InvalidInputException("Invalid password credential encoding.");
        }
    }

    private static int parseInteger(String value, String field) throws InvalidInputException {
        try {
            return Integer.parseInt(value);
        } catch (NumberFormatException exception) {
            throw new InvalidInputException(field + " must be an integer.");
        }
    }

    private static boolean parseBoolean(String value, String field) throws InvalidInputException {
        return switch (value) {
            case "true" -> true;
            case "false" -> false;
            default -> throw new InvalidInputException(field + " must be true or false.");
        };
    }

    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("\t", "\\t").replace("\r", "\\r").replace("\n", "\\n");
    }

    private static String unescape(String value) throws InvalidInputException {
        StringBuilder decoded = new StringBuilder();
        for (int index = 0; index < value.length(); index++) {
            char character = value.charAt(index);
            if (character != '\\') {
                decoded.append(character);
                continue;
            }
            index++;
            if (index == value.length()) {
                throw new InvalidInputException("Incomplete text escape.");
            }
            decoded.append(switch (value.charAt(index)) {
                case '\\' -> '\\';
                case 't' -> '\t';
                case 'r' -> '\r';
                case 'n' -> '\n';
                default -> throw new InvalidInputException("Unknown text escape.");
            });
        }
        return decoded.toString();
    }
}
