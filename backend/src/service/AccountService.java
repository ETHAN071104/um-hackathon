package service;

import exception.AuthenticationException;
import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import model.CapabilityProfile;
import model.CollaborationPreferences;
import model.PasswordCredential;
import model.Student;
import repository.StudentFileStore;
import repository.StudentRepository;

import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

public final class AccountService {
    public static final String DEFAULT_MATRIC_PATTERN = "[A-Z0-9][A-Z0-9-]{3,23}";

    private final StudentFileStore store;
    private final Pattern matricPattern;
    private final PasswordHasher passwords = new PasswordHasher();
    private StudentRepository students;

    public AccountService(StudentFileStore store, int capacity, Pattern matricPattern)
            throws DataPersistenceException, InvalidInputException {
        this.store = store;
        this.matricPattern = matricPattern;
        this.students = store.load(capacity);
    }

    public Student register(String fullName, String matric, String programme, int year, String password,
                            String confirmation)
            throws InvalidInputException, DuplicateRecordException, RepositoryFullException, DataPersistenceException {
        if (password == null || !password.equals(confirmation)) {
            throw new InvalidInputException("Passwords must match.");
        }
        CapabilityProfile pending = new CapabilityProfile(0, 0, 0, new String[0], false);
        return create(fullName, matric, programme, year, password, pending, false, false, CollaborationPreferences.NONE);
    }

    Student registerDemo(String fullName, String matric, String programme, int year, String password,
                         CapabilityProfile profile, boolean available, CollaborationPreferences preferences)
            throws InvalidInputException, DuplicateRecordException, RepositoryFullException, DataPersistenceException {
        return create(fullName, matric, programme, year, password, profile, available, true, preferences);
    }

    private Student create(String fullName, String matric, String programme, int year, String password,
                           CapabilityProfile profile, boolean available, boolean demo, CollaborationPreferences preferences)
            throws InvalidInputException, DuplicateRecordException, RepositoryFullException, DataPersistenceException {
        String matricNumber = normalizeMatric(matric);
        String name = validateText(fullName, "Full name", 100);
        String course = validateProgramme(programme);
        int studyYear = validateYear(year);
        if (password == null || password.length() > 256 || password.codePointCount(0, password.length()) < 8
                || password.codePointCount(0, password.length()) > 128 || password.isBlank()) {
            throw new InvalidInputException("Enter a password of 8 to 128 characters.");
        }
        synchronized (this) {
            requireUnusedMatric(matricNumber);
        }
        Student student = new Student(UUID.randomUUID().toString(), matricNumber, name, studyYear, course, profile,
                available, passwords.hash(password), demo, preferences);
        synchronized (this) {
            requireUnusedMatric(matricNumber);
            StudentRepository proposed = students.copy();
            proposed.add(student);
            commit(proposed);
            return student;
        }
    }

    private void requireUnusedMatric(String matricNumber) throws DuplicateRecordException {
        for (Student existing : students.getAll()) {
            if (existing.getMatricNumber().strip().equalsIgnoreCase(matricNumber)) {
                throw new DuplicateRecordException("An account with that matric number already exists.");
            }
        }
    }

    public Student authenticate(String matric, String password) throws AuthenticationException {
        if (password == null || password.isEmpty() || password.length() > 256
                || password.codePointCount(0, password.length()) > 128) {
            throw invalidCredentials();
        }
        Student student = null;
        try {
            String matricNumber = normalizeMatric(matric);
            synchronized (this) {
                student = students.findByMatricNumber(matricNumber);
            }
        } catch (InvalidInputException | RecordNotFoundException exception) {
            // An unknown account still takes the password verification path.
        }
        PasswordCredential credential = student == null ? null : student.getCredential();
        if (!passwords.verify(password, credential)) throw invalidCredentials();
        return student;
    }

    public synchronized Student findById(String studentId) throws RecordNotFoundException {
        return students.findById(studentId);
    }

    public synchronized int getCount() { return students.getCount(); }

    public synchronized Student[] studentSnapshot() { return students.getAll(); }

    public synchronized Student updateCollaboration(String studentId, CollaborationPreferences preferences)
            throws RecordNotFoundException, InvalidInputException, DataPersistenceException {
        return replace(students.findById(studentId).withCollaborationPreferences(preferences));
    }

    public synchronized Student updateProfile(String studentId, String fullName, String programme, Integer year)
            throws RecordNotFoundException, InvalidInputException, DataPersistenceException {
        Student previous = students.findById(studentId);
        if (fullName == null && programme == null && year == null) {
            throw new InvalidInputException("Provide a profile field to update.");
        }
        Student updated = previous.withDetails(
                fullName == null ? previous.getFullName() : validateText(fullName, "Full name", 100),
                programme == null ? previous.getProgramme() : validateProgramme(programme),
                year == null ? previous.getYearOfStudy() : validateYear(year), previous.isAvailable());
        return replace(updated);
    }

    public synchronized Student updateAvailability(String studentId, boolean available)
            throws RecordNotFoundException, InvalidInputException, DataPersistenceException {
        Student previous = students.findById(studentId);
        return replace(previous.withDetails(previous.getFullName(), previous.getProgramme(),
                previous.getYearOfStudy(), available));
    }

    public synchronized Student saveConfirmedProfile(String studentId, CapabilityProfile profile)
            throws RecordNotFoundException, InvalidInputException, DataPersistenceException {
        if (!profile.isConfirmed() || !profile.getSource().isOnboardingSource()) {
            throw new InvalidInputException("A confirmed onboarding profile is required.");
        }
        return replace(students.findById(studentId).withCapabilityProfile(profile));
    }

    private Student replace(Student updated)
            throws RecordNotFoundException, InvalidInputException, DataPersistenceException {
        StudentRepository proposed = students.copy();
        proposed.replaceDetails(updated);
        commit(proposed);
        return updated;
    }

    private void commit(StudentRepository proposed) throws DataPersistenceException {
        store.save(proposed);
        students = proposed;
    }

    private String normalizeMatric(String value) throws InvalidInputException {
        if (value != null && value.length() <= 64) {
            String stripped = value.strip();
            if (stripped.matches("[A-Za-z0-9-]{1,32}")) {
                String normalized = stripped.toUpperCase(Locale.ROOT);
                if (matricPattern.matcher(normalized).matches()) return normalized;
            }
        }
        throw new InvalidInputException("Enter a matric number in the project format.");
    }

    private static String validateText(String value, String field, int maxLength) throws InvalidInputException {
        if (value == null || value.length() > maxLength * 2) {
            throw new InvalidInputException(field + " is required and can contain up to " + maxLength + " characters.");
        }
        String text = value.strip();
        if (text.isEmpty() || text.codePointCount(0, text.length()) > maxLength
                || text.codePoints().anyMatch(Character::isISOControl)) {
            throw new InvalidInputException(field + " must be a single line of 1 to " + maxLength + " characters.");
        }
        return text;
    }

    private static int validateYear(int year) throws InvalidInputException {
        if (year < 1 || year > 7) throw new InvalidInputException("Choose a year of study from 1 to 7.");
        return year;
    }

    private static String validateProgramme(String value) throws InvalidInputException {
        String programme = validateText(value, "Programme", 100);
        if (programme.codePoints().noneMatch(Character::isLetter)) {
            throw new InvalidInputException("Enter a programme name containing at least one letter.");
        }
        return programme;
    }

    private static AuthenticationException invalidCredentials() {
        return new AuthenticationException("Invalid matric number or password.");
    }
}
