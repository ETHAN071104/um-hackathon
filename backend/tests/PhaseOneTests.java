import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import model.CapabilityProfile;
import model.ClassificationSource;
import model.CollaborationPreferences;
import model.RequestForm;
import model.HelpRequest;
import model.RequestCategory;
import model.RequestStatus;
import model.Student;
import repository.RequestRepository;
import repository.StudentFileStore;
import repository.StudentRepository;
import util.Json;

import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Arrays;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

public final class PhaseOneTests {
    private static final Instant CREATED_AT = Instant.parse("2026-01-01T00:00:00Z");
    private static final String HEADER = "retriever-students-v1\n";
    private static final String ROW = "s1\tMAT1\tAina\t2\tComputer Science\ttrue\t50\t60\t70\tfalse\n";

    private static int passed;

    public static void main(String[] args) throws Exception {
        run("valid student and capability profile", PhaseOneTests::validStudentAndProfile);
        run("invalid student fields and capability scores", PhaseOneTests::invalidInput);
        run("student repository lookups, duplicates, and capacity", PhaseOneTests::studentRepository);
        run("concurrent student adds preserve uniqueness", PhaseOneTests::concurrentAdds);
        run("request repository and polymorphic eligibility", PhaseOneTests::requestRepository);
        run("UTF-8 student and profile round trip and replacement", PhaseOneTests::roundTrip);
        run("missing and empty student files", PhaseOneTests::emptyFiles);
        run("malformed, duplicate, and over-capacity persistence input", PhaseOneTests::invalidFiles);
        run("failed writes preserve the existing file", PhaseOneTests::failedWrites);
        run("JSON string escaping", PhaseOneTests::jsonEscaping);
        System.out.println(passed + " test groups passed.");
    }

    private static void validStudentAndProfile() throws Exception {
        String[] tags = {"Java", "Git"};
        CapabilityProfile profile = new CapabilityProfile(0, 100, 50, tags, true);
        tags[0] = "changed";
        profile.getSkillTags()[1] = "changed";
        check(Arrays.equals(new String[] {"Java", "Git"}, profile.getSkillTags()), "Skill tags are copied");
        check(profile.getSkillCount() == 2 && profile.isConfirmed(), "Profile metadata");
        check(profile.getTechnicalScore() == 0 && profile.getAcademicScore() == 100
                && profile.getCompanionScore() == 50, "Score boundaries are valid");

        Student student = new Student("s1", "Mat01", "Aina Tan", 2, "Computer Science", profile, true);
        check(student.getStudentId().equals("s1") && student.getMatricNumber().equals("Mat01"), "Student identity");
        check(student.getFullName().equals("Aina Tan") && student.getProgramme().equals("Computer Science")
                && student.getYearOfStudy() == 2, "Student details");
        check(student.isAvailable() && student.getCapabilityProfile() == profile, "Student profile association");
    }

    private static void invalidInput() throws Exception {
        expect(InvalidInputException.class, () -> new CapabilityProfile(-1, 0, 0, new String[0], false));
        expect(InvalidInputException.class, () -> new CapabilityProfile(0, 101, 0, new String[0], false));
        expect(InvalidInputException.class, () -> new CapabilityProfile(0, 0, 101, new String[0], false));
        expect(InvalidInputException.class, () -> new CapabilityProfile(0, 0, 0, new String[] {" "}, false));
        expect(InvalidInputException.class, () -> new CapabilityProfile(0, 0, 0,
                new String[CapabilityProfile.MAX_SKILLS + 1], false));
        expect(InvalidInputException.class, () -> new Student("s1", "Mat01", "Aina", 0, "CS", null, true));
        expect(InvalidInputException.class, () -> new Student("s1", "Mat01", "Aina", 1, "CS", null, true));
        expect(InvalidInputException.class, () -> student(" ", "MAT1"));
        expect(InvalidInputException.class, () -> new StudentRepository(0));
        expect(InvalidInputException.class, () -> new RequestRepository(-1));
    }

    private static void studentRepository() throws Exception {
        StudentRepository repository = new StudentRepository(1);
        Student student = student("s1", "Mat01");
        repository.add(student);
        check(repository.findById("s1") == student, "Find by ID");
        check(repository.findByMatricNumber("MAT01") == student, "Find by matric number ignoring case");
        expect(DuplicateRecordException.class, () -> repository.add(student("s1", "Mat02")));
        expect(DuplicateRecordException.class, () -> repository.add(student("s2", "mat01")));
        expect(RepositoryFullException.class, () -> repository.add(student("s2", "Mat02")));
        expect(RecordNotFoundException.class, () -> repository.findById("s2"));
        expect(RecordNotFoundException.class, () -> repository.findByMatricNumber("MAT02"));
        check(repository.getCount() == 1 && repository.getAll().length == 1, "Count and snapshot size");
        repository.getAll()[0] = null;
        check(repository.findById("s1") == student, "Backing array is private");
    }

    private static void concurrentAdds() throws Exception {
        StudentRepository repository = new StudentRepository(1);
        Student student = student("s1", "MAT1");
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger duplicates = new AtomicInteger();
        AtomicReference<Exception> failure = new AtomicReference<>();
        Runnable add = () -> {
            ready.countDown();
            try {
                start.await();
                repository.add(student);
            } catch (DuplicateRecordException exception) {
                duplicates.incrementAndGet();
            } catch (Exception exception) {
                failure.set(exception);
            }
        };
        Thread first = new Thread(add);
        Thread second = new Thread(add);
        first.start();
        second.start();
        ready.await();
        start.countDown();
        first.join();
        second.join();
        check(failure.get() == null, "Unexpected concurrent add failure: " + failure.get());
        check(repository.getCount() == 1 && duplicates.get() == 1, "One winner and one duplicate");
    }

    private static void requestRepository() throws Exception {
        RequestRepository repository = new RequestRepository(3);
        RequestForm technical = new RequestForm(RequestCategory.TECHNICAL, "Git help", "Review a pull request",
                "Git", "", "", "", false, "", "", "", "", "", "", "", "", "");
        RequestForm academic = new RequestForm(RequestCategory.ACADEMIC, "Course help", "Revision guidance",
                "Revision", "", "", "Revision", false, "", "", "", "", "", "", "", "", "");
        RequestForm companion = new RequestForm(RequestCategory.COMPANION, "Find a teammate", "Join a campus hackathon",
                "", "", "", "", false, "HACKATHON_TEAM", "Campus event", "Developer", "IN_PERSON",
                "2030-05-20", "", "", "", "");
        repository.add(HelpRequest.create("r1", "s1", technical, ClassificationSource.MANUAL, CREATED_AT));
        repository.add(HelpRequest.create("r2", "s1", academic, ClassificationSource.MANUAL, CREATED_AT));
        repository.add(HelpRequest.create("r3", "s1", companion, ClassificationSource.MANUAL, CREATED_AT));
        CapabilityProfile profile = new CapabilityProfile(49, 80, 100, new String[] {"Revision"}, false);
        Student candidate = new Student("s2", "MAT2", "Sri", 1, "Computer Science", profile, true)
                .withCollaborationPreferences(new CollaborationPreferences(
                        CollaborationPreferences.Hackathon.parse("2030-05-20", "Developer", "ANY"), null));
        HelpRequest[] requests = repository.getAll();
        RequestCategory[] expectedCategories = {RequestCategory.TECHNICAL, RequestCategory.ACADEMIC,
                RequestCategory.COMPANION};
        boolean[] eligible = {false, true, true};
        check(repository.getCount() == 3 && requests.length == 3, "Request count");
        for (int index = 0; index < requests.length; index++) {
            HelpRequest request = requests[index];
            check(request.getCategory() == expectedCategories[index], "Polymorphic category");
            check(request.meetsCategoryCriteria(candidate) == eligible[index], "Polymorphic eligibility");
            check(request.getStatus() == RequestStatus.OPEN, "Initial request status");
        }
        Student technicalCandidate = new Student("s3", "MAT3", "Aina", 2, "CS",
                new CapabilityProfile(80, 40, 20, new String[] {"git"}, false), true);
        check(requests[0].meetsCategoryCriteria(technicalCandidate), "Technical candidate meets threshold");
        check(!requests[1].meetsCategoryCriteria(technicalCandidate), "Academic candidate falls below threshold");
        check(!requests[2].meetsCategoryCriteria(technicalCandidate), "Companion candidate falls below threshold");

        HelpRequest request = repository.findById("r1");
        check(request == requests[0] && request.getCreatedAt().equals(CREATED_AT), "Request lookup and timestamp");
        request.cancel();
        check(request.getStatus() == RequestStatus.CANCELLED, "Controlled cancellation");
        expect(InvalidInputException.class, request::cancel);
        expect(DuplicateRecordException.class, () -> repository.add(request));
        expect(RepositoryFullException.class, () -> repository.add(
                HelpRequest.create("r4", "s1", technical, ClassificationSource.MANUAL, CREATED_AT)));
        expect(RecordNotFoundException.class, () -> repository.findById("r4"));
        requests[0] = null;
        check(repository.findById("r1") == request, "Backing array is private");
    }

    private static void roundTrip() throws Exception {
        withTempDirectory(directory -> {
            Path file = directory.resolve("nested/students.txt");
            StudentFileStore store = new StudentFileStore(file);
            StudentRepository repository = new StudentRepository(2);
            CapabilityProfile profile = new CapabilityProfile(88, 72, 93,
                    new String[] {"Java\tGit", "Line\r\nnext", "literal\\n", "தமிழ்"}, true);
            Student original = new Student("s\\t1", "Mat\t1", "Méi 🐕\nTan", 3,
                    "Computing\r\n& IT", profile, false);
            repository.add(original);
            store.save(repository);
            check(Files.readString(file).contains("Méi 🐕\\nTan"), "UTF-8 with escaped newline");

            repository.add(student("s2", "Mat2"));
            store.save(repository);
            StudentRepository restored = new StudentFileStore(file).load(2);
            Student loaded = restored.findById(original.getStudentId());
            CapabilityProfile loadedProfile = loaded.getCapabilityProfile();
            check(restored.getCount() == 2 && loaded != original, "Fresh repository restores both records");
            check(loaded.getMatricNumber().equals(original.getMatricNumber())
                    && loaded.getFullName().equals(original.getFullName())
                    && loaded.getProgramme().equals(original.getProgramme())
                    && loaded.getYearOfStudy() == original.getYearOfStudy()
                    && loaded.isAvailable() == original.isAvailable(), "Student fields round trip");
            check(loadedProfile.getTechnicalScore() == 88 && loadedProfile.getAcademicScore() == 72
                    && loadedProfile.getCompanionScore() == 93 && loadedProfile.isConfirmed()
                    && loadedProfile.getSkillCount() == 4
                    && Arrays.equals(loadedProfile.getSkillTags(), profile.getSkillTags()), "Profile fields round trip");
            check(restored.findById("s2").getCapabilityProfile().getSkillCount() == 0, "Zero tags round trip");
        });
    }

    private static void emptyFiles() throws Exception {
        withTempDirectory(directory -> {
            Path file = directory.resolve("students.txt");
            StudentFileStore store = new StudentFileStore(file);
            check(store.load(1).getCount() == 0 && Files.notExists(file), "Missing file is treated as empty");
            Files.createFile(file);
            check(store.load(1).getCount() == 0, "Zero-byte file is treated as empty");
            store.save(new StudentRepository(1));
            check(store.load(1).getCount() == 0, "Header-only snapshot reloads");
        });
    }

    private static void invalidFiles() throws Exception {
        withTempDirectory(directory -> {
            Path file = directory.resolve("students.txt");
            StudentFileStore store = new StudentFileStore(file);
            String[] malformed = {"unknown header\n", HEADER + "too few fields\n",
                    HEADER + ROW.replace("true", "yes"), HEADER + ROW.replace("50", "101"),
                    HEADER + ROW.replace("Aina", "Ai\\qa"), HEADER + ROW.replace("Aina", "Aina\\")};
            for (String input : malformed) {
                Files.writeString(file, input);
                expect(DataPersistenceException.class, () -> store.load(2));
                check(Files.readString(file).equals(input), "Malformed file was preserved");
            }

            Files.write(file, new byte[] {(byte) 0xC3, 0x28});
            expect(DataPersistenceException.class, () -> store.load(2));

            Files.writeString(file, HEADER + ROW + ROW.replace("s1", "s2").replace("MAT1", "mat1"));
            DataPersistenceException duplicate = expect(DataPersistenceException.class, () -> store.load(2));
            check(duplicate.getCause() instanceof DuplicateRecordException && duplicate.getMessage().contains("line 3"),
                    "Duplicate matric number detected with record line");

            Files.writeString(file, HEADER + ROW + ROW.replace("s1", "s2").replace("MAT1", "MAT2"));
            DataPersistenceException overflow = expect(DataPersistenceException.class, () -> store.load(1));
            check(overflow.getCause() instanceof RepositoryFullException, "Oversized file rejected");
        });
    }

    private static void failedWrites() throws Exception {
        withTempDirectory(directory -> {
            Path file = directory.resolve("students.txt");
            Files.writeString(file, HEADER + ROW);
            StudentFileStore store = new StudentFileStore(file);
            StudentRepository repository = store.load(2);
            repository.add(new Student("s2", "MAT2", "Broken UTF-16 \uD800", 1, "CS",
                    new CapabilityProfile(0, 0, 0, new String[0], false), false));
            expect(DataPersistenceException.class, () -> store.save(repository));
            check(Files.readString(file).equals(HEADER + ROW), "Failed encoding kept the previous snapshot");
            expect(DataPersistenceException.class, () -> new StudentFileStore(file.resolve("blocked.txt"))
                    .save(repository));
        });
    }

    private static void jsonEscaping() {
        check(Json.quote("\"\\\b\f\n\r\t\u0001é🐕").equals("\"\\\"\\\\\\b\\f\\n\\r\\t\\u0001é\\ud83d\\udc15\""),
                "Quote, control characters, and Unicode are encoded as JSON");
    }

    private static Student student(String id, String matric) throws InvalidInputException {
        return new Student(id, matric, "Aina", 2, "Computer Science",
                new CapabilityProfile(75, 40, 20, new String[0], false), true);
    }

    private static void run(String name, CheckedAction action) throws Exception {
        action.run();
        passed++;
        System.out.println("PASS " + name);
    }

    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    private static <T extends Exception> T expect(Class<T> expected, CheckedAction action) throws Exception {
        try {
            action.run();
        } catch (Exception exception) {
            if (expected.isInstance(exception)) return expected.cast(exception);
            throw new AssertionError("Expected " + expected.getSimpleName(), exception);
        }
        throw new AssertionError("Expected " + expected.getSimpleName() + " to be thrown");
    }

    private static void withTempDirectory(DirectoryAction action) throws Exception {
        Path directory = Files.createTempDirectory("retriever-phase-one-");
        try {
            action.run(directory);
        } finally {
            deleteDirectory(directory);
        }
    }

    private static void deleteDirectory(Path directory) throws IOException {
        try (DirectoryStream<Path> entries = Files.newDirectoryStream(directory)) {
            for (Path entry : entries) {
                if (Files.isDirectory(entry)) {
                    deleteDirectory(entry);
                } else {
                    Files.delete(entry);
                }
            }
        }
        Files.delete(directory);
    }

    @FunctionalInterface
    private interface CheckedAction { void run() throws Exception; }

    @FunctionalInterface
    private interface DirectoryAction { void run(Path directory) throws Exception; }
}
