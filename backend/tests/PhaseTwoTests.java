import exception.AuthenticationException;
import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import model.Student;
import model.UserSession;
import repository.SessionRepository;
import repository.StudentFileStore;
import service.AccountService;
import service.DemoSeeder;
import util.Json;

import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.Comparator;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;

public final class PhaseTwoTests {
    private static final String PASSWORD = "  Synthetic#42 ";
    private static final String LEGACY_HEADER = "retriever-students-v1\n";
    private static final String CURRENT_HEADER = "retriever-students-v4\n";
    private static final Pattern MATRIC = Pattern.compile(AccountService.DEFAULT_MATRIC_PATTERN);

    public static void main(String[] args) throws Exception {
        run("registration validation, normalization, and capacity", PhaseTwoTests::registration);
        run("salted credentials, exact passwords, and authentication after restart", PhaseTwoTests::credentials);
        run("independent sessions, expiration, revocation, and capacity", ignored -> sessions());
        run("concurrent session creation and revocation", ignored -> concurrentSessions());
        run("profile and availability survive restart", PhaseTwoTests::profile);
        run("failed registration and profile writes leave memory and disk unchanged", PhaseTwoTests::failedWrites);
        run("version 1 migration preserves student and capability data", PhaseTwoTests::legacy);
        run("concurrent duplicate registration commits once", PhaseTwoTests::concurrentRegistration);
        run("bounded JSON input and Unicode", ignored -> json());
        run("one writer can own a student file", PhaseTwoTests::ownership);
        run("demo seeding is repeatable and preserves existing accounts", PhaseTwoTests::seeding);
        System.out.println("11 Phase 2 test groups passed.");
    }

    private static void registration(Path file) throws Exception {
        AccountService accounts = accounts(file, 1);
        Student student = register(accounts, " demo-aa ", "Synthetic Student");
        check(student.getMatricNumber().equals("DEMO-AA") && student.getCredential() != null, "Account created");
        check(!student.getCapabilityProfile().isConfirmed() && !student.isAvailable() && !student.isDemo(),
                "New profile is pending and availability starts off");
        check(accounts.findById(student.getStudentId()) == student, "Committed student is available by ID");
        expect(DuplicateRecordException.class, () -> register(accounts, "DEMO-AA", "Duplicate Person"));
        expect(DuplicateRecordException.class, () -> register(accounts, "demo-aa", "Duplicate Person"));
        expect(InvalidInputException.class, () -> register(accounts, "bad#id", "Invalid Matric"));
        expect(InvalidInputException.class, () -> register(accounts, "DEMO-AB", "x".repeat(101)));
        expect(InvalidInputException.class, () -> accounts.register("Student", "DEMO-AB", "CS", 8, PASSWORD, PASSWORD));
        expect(InvalidInputException.class, () -> accounts.register("Student", "DEMO-AB", "123", 2, PASSWORD, PASSWORD));
        expect(InvalidInputException.class, () -> accounts.register("Student", "DEMO-AB", "CS", 2, "short", "short"));
        expect(InvalidInputException.class, () -> accounts.register("Student", "DEMO-AB", "CS", 2, PASSWORD, "different"));
        expect(RepositoryFullException.class, () -> register(accounts, "DEMO-AB", "Extra Student"));
        check(accounts.getCount() == 1 && accounts(file, 1).getCount() == 1, "Rejected registration leaves one record");

        AccountService configured = new AccountService(new StudentFileStore(file.resolveSibling("configured.txt")),
                1, Pattern.compile("LOCAL-[0-9]{2}"));
        expect(InvalidInputException.class, () -> register(configured, "DEMO-AB", "Student"));
        check(register(configured, "local-12", "Student").getMatricNumber().equals("LOCAL-12"), "Configured pattern");
    }

    private static void credentials(Path file) throws Exception {
        AccountService accounts = accounts(file, 3);
        Student one = register(accounts, "DEMO-AA", "Synthetic A");
        Student two = register(accounts, "DEMO-AB", "Synthetic B");
        check(!Arrays.equals(one.getCredential().getSalt(), two.getCredential().getSalt()), "Salts are unique");
        check(!Arrays.equals(one.getCredential().getHash(), two.getCredential().getHash()), "Hashes differ");
        check(one.getCredential().getSalt().length == 16 && one.getCredential().getHash().length == 32
                && one.getCredential().getIterations() == 600000, "Stored KDF parameters");
        String snapshot = Files.readString(file);
        check(snapshot.startsWith(CURRENT_HEADER) && !snapshot.contains(PASSWORD.strip()), "No plaintext in TXT");
        AccountService restarted = accounts(file, 3);
        check(restarted.authenticate("demo-aa", PASSWORD).getStudentId().equals(one.getStudentId()),
                "Correct password loads from disk");
        AuthenticationException incorrect = expect(AuthenticationException.class,
                () -> restarted.authenticate("DEMO-AA", PASSWORD.strip()));
        AuthenticationException unknown = expect(AuthenticationException.class,
                () -> restarted.authenticate("DEMO-ZZ", PASSWORD));
        check(incorrect.getMessage().equals(unknown.getMessage()), "Generic error for wrong and unknown credentials");
    }

    private static void sessions() throws Exception {
        TestClock clock = new TestClock();
        SessionRepository sessions = new SessionRepository(2, Duration.ofSeconds(5), clock);
        UserSession one = sessions.create("A");
        UserSession two = sessions.create("A");
        check(!one.getToken().equals(two.getToken()) && one.getToken().matches("[A-Za-z0-9_-]{43}"),
                "Two tokens for the same student");
        check(sessions.require(one.getToken()).getStudentId().equals("A"), "Token identifies its student");
        expect(RepositoryFullException.class, () -> sessions.create("B"));
        expect(AuthenticationException.class, () -> sessions.require("invalid"));
        sessions.revoke(one.getToken());
        expect(AuthenticationException.class, () -> sessions.require(one.getToken()));
        check(sessions.require(two.getToken()) == two, "Independent logout");
        UserSession three = sessions.create("B");
        clock.now = clock.now.plusSeconds(5);
        expect(AuthenticationException.class, () -> sessions.require(three.getToken()));
        check(sessions.create("C") != null && sessions.create("D") != null, "Expired slots reclaimed");
        expect(AuthenticationException.class, () -> new SessionRepository(2, Duration.ofHours(8), clock)
                .require(two.getToken()));
    }

    private static void concurrentSessions() throws Exception {
        SessionRepository sessions = new SessionRepository(4, Duration.ofHours(1), Clock.systemUTC());
        UserSession[] results = new UserSession[4];
        race(results.length, index -> {
            results[index] = sessions.create("S" + index);
            check(sessions.require(results[index].getToken()) == results[index], "Session lookup");
        });
        for (int i = 0; i < results.length; i++) {
            for (int j = i + 1; j < results.length; j++) {
                check(!results[i].getToken().equals(results[j].getToken()), "Concurrent tokens are distinct");
            }
        }
        race(results.length, index -> sessions.revoke(results[index].getToken()));
        for (UserSession result : results) expect(AuthenticationException.class, () -> sessions.require(result.getToken()));
    }

    private static void profile(Path file) throws Exception {
        AccountService accounts = accounts(file, 2);
        String id = register(accounts, "DEMO-AA", "Synthetic A").getStudentId();
        race(2, index -> {
            if (index == 0) accounts.updateProfile(id, "Updated Student", "Data Science", 3);
            else accounts.updateAvailability(id, true);
        });
        Student restored = accounts(file, 2).authenticate("DEMO-AA", PASSWORD);
        check(restored.getFullName().equals("Updated Student") && restored.getProgramme().equals("Data Science")
                && restored.getYearOfStudy() == 3 && restored.isAvailable(), "Both changes survive restart");
        check(restored.getMatricNumber().equals("DEMO-AA") && !restored.getCapabilityProfile().isConfirmed(),
                "Profile update preserves protected fields");
    }

    private static void failedWrites(Path file) throws Exception {
        AccountService accounts = accounts(file, 3);
        Student original = register(accounts, "DEMO-AA", "Synthetic A");
        String snapshot = Files.readString(file);
        expect(DataPersistenceException.class, () -> register(accounts, "DEMO-AB", "Invalid UTF-16 \uD800"));
        expect(DataPersistenceException.class, () -> accounts.updateProfile(original.getStudentId(),
                "Invalid UTF-16 \uD800", "Data Science", 3));
        check(accounts.getCount() == 1 && accounts.findById(original.getStudentId()) == original,
                "Failed writes did not publish candidate repositories");
        expect(AuthenticationException.class, () -> accounts.authenticate("DEMO-AB", PASSWORD));
        check(Files.readString(file).equals(snapshot), "Previous snapshot remains byte-for-byte unchanged");
        check(accounts(file, 3).findById(original.getStudentId()).getFullName().equals("Synthetic A"), "Disk still loads");
    }

    private static void legacy(Path file) throws Exception {
        String legacy = LEGACY_HEADER + "old-id\tOLD-01\tMéi\\nTan\t3\tComputing\ttrue\t70\t71\t72\ttrue\tGit\\tJava\n";
        Files.writeString(file, legacy);
        AccountService accounts = accounts(file, 3);
        Student old = accounts.findById("old-id");
        check(old.getCredential() == null && old.isAvailable() && old.getCapabilityProfile().isConfirmed(),
                "Legacy fields available before migration");
        expect(AuthenticationException.class, () -> accounts.authenticate("OLD-01", PASSWORD));
        expect(DuplicateRecordException.class, () -> register(accounts, "old-01", "New Name"));
        check(Files.readString(file).equals(legacy), "Reading and failed legacy operations do not rewrite the file");

        register(accounts, "DEMO-AA", "Synthetic A");
        AccountService reopened = accounts(file, 3);
        Student restored = reopened.findById("old-id");
        check(Files.readString(file).startsWith(CURRENT_HEADER) && reopened.getCount() == 2, "Forward write and reload");
        check(restored.getCredential() == null && restored.getFullName().equals("Méi\nTan")
                && restored.getCapabilityProfile().getAcademicScore() == 71
                && restored.getCapabilityProfile().getSkillTags()[0].equals("Git\tJava"), "Legacy fields survived");
        check(reopened.authenticate("DEMO-AA", PASSWORD) != null, "New credential survives migration");

        String corrupt = Files.readString(file).replace("pbkdf2-sha256-v1", "unknown-version");
        Files.writeString(file, corrupt);
        expect(DataPersistenceException.class, () -> accounts(file, 3));
        check(Files.readString(file).equals(corrupt), "Unreadable credential data remains intact");
    }

    private static void concurrentRegistration(Path file) throws Exception {
        AccountService accounts = accounts(file, 4);
        AtomicInteger duplicates = new AtomicInteger();
        race(2, index -> {
            try {
                register(accounts, index == 0 ? "DEMO-AA" : " demo-aa ", "Synthetic " + index);
            } catch (DuplicateRecordException duplicate) {
                duplicates.incrementAndGet();
            }
        });
        check(duplicates.get() == 1 && accounts.getCount() == 1 && accounts(file, 4).getCount() == 1,
                "One publish and one duplicate");
    }

    private static void json() throws Exception {
        Json.Fields fields = Json.parseFields("{\"text\":\"escaped \\\"🐕\",\"number\":-1,\"flag\":true}");
        check(fields.text("text").equals("escaped \"🐕") && fields.integer("number") == -1 && fields.flag("flag"),
                "Escaping and scalar fields");
        check(Json.parseFields("{\"value\":\"\\uD83D\\uDC15\"}").text("value").equals("🐕"), "Surrogate pair");
        for (String bad : new String[] {"{\"a\":1,\"\\u0061\":2}", "{\"a\":01}", "{\"a\":null}", "{\"a\":{}}",
                "{\"a\":1,}", "{\"a\":\"\\uD800\"}", "{\"a\":true}x", "{\"a\":\"\\q\"}"}) {
            expect(InvalidInputException.class, () -> Json.parseFields(bad));
        }
    }

    private static void ownership(Path file) throws Exception {
        StudentFileStore store = new StudentFileStore(file);
        try (FileChannel first = store.acquireOwnership()) {
            expect(DataPersistenceException.class, () -> new StudentFileStore(file).acquireOwnership());
        }
        try (FileChannel second = store.acquireOwnership()) {
            check(second.isOpen(), "Ownership released by closing the channel");
        }
    }

    private static void seeding(Path file) throws Exception {
        AccountService accounts = accounts(file, 20);
        Student existing = register(accounts, "DEMO-101", "Existing Student");
        DemoSeeder.seed(accounts);
        DemoSeeder.seed(accounts);
        check(accounts.getCount() == 12, "Demo seed is idempotent");
        check(accounts.findById(existing.getStudentId()) == existing && !existing.isDemo(), "Existing account retained");
        Student helper = accounts.authenticate("DEMO-102", "RetrieverDemo!25");
        check(helper.isDemo() && helper.getCapabilityProfile().isConfirmed(), "Synthetic profile labeled");
        check(!accounts.authenticate("DEMO-106", "RetrieverDemo!25").isAvailable(), "Unavailable demo student");
    }

    private static AccountService accounts(Path file, int capacity) throws Exception {
        return new AccountService(new StudentFileStore(file), capacity, MATRIC);
    }

    private static Student register(AccountService accounts, String matric, String name) throws Exception {
        return accounts.register(name, matric, "Computer Science", 2, PASSWORD, PASSWORD);
    }

    private static void run(String name, FileAction action) throws Exception {
        Path directory = Files.createTempDirectory("retriever-phase-two-");
        try {
            action.run(directory.resolve("students.txt"));
            System.out.println("PASS " + name);
        } finally {
            try (var paths = Files.walk(directory)) {
                for (Path path : paths.sorted(Comparator.reverseOrder()).toArray(Path[]::new)) Files.delete(path);
            }
        }
    }

    private static void race(int count, ThreadAction action) throws Exception {
        CountDownLatch ready = new CountDownLatch(count);
        CountDownLatch start = new CountDownLatch(1);
        AtomicReference<Throwable> error = new AtomicReference<>();
        Thread[] threads = new Thread[count];
        for (int index = 0; index < count; index++) {
            int worker = index;
            threads[index] = new Thread(() -> {
                ready.countDown();
                try {
                    start.await();
                    action.run(worker);
                } catch (Throwable failure) {
                    error.compareAndSet(null, failure);
                }
            });
            threads[index].start();
        }
        ready.await();
        start.countDown();
        for (Thread thread : threads) thread.join();
        if (error.get() != null) throw new AssertionError("Concurrent operation failed", error.get());
    }

    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    private static <T extends Exception> T expect(Class<T> type, Action action) throws Exception {
        try {
            action.run();
        } catch (Exception exception) {
            if (type.isInstance(exception)) return type.cast(exception);
            throw new AssertionError("Expected " + type.getSimpleName(), exception);
        }
        throw new AssertionError("Expected " + type.getSimpleName());
    }

    private static final class TestClock extends Clock {
        private Instant now = Instant.parse("2026-01-01T00:00:00Z");
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return Clock.fixed(now, zone); }
        @Override public Instant instant() { return now; }
    }

    @FunctionalInterface private interface Action { void run() throws Exception; }
    @FunctionalInterface private interface ThreadAction { void run(int index) throws Exception; }
    @FunctionalInterface private interface FileAction { void run(Path file) throws Exception; }
}
