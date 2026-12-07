import exception.AiException;
import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import model.AcademicRequest;
import model.CapabilityProfile;
import model.ClassificationSource;
import model.CollaborationPreferences;
import model.CommittedRequest;
import model.CompanionRequest;
import model.HelpRequest;
import model.MatchResult;
import model.MatchingPolicy;
import model.PasswordCredential;
import model.ProfileSource;
import model.RequestCategory;
import model.RequestForm;
import model.Student;
import model.TechnicalRequest;
import repository.RequestFileStore;
import repository.RequestRepository;
import repository.StudentFileStore;
import service.AccountService;
import service.MatchingEngine;
import service.RequestClassifier;
import service.RequestService;
import service.ai.AiProvider;
import util.Json;
import util.RequestJson;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.Comparator;
import java.util.Random;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;

public final class PhaseFourTests {
    static final Instant NOW = Instant.parse("2030-05-18T12:00:00Z");
    static final Clock CLOCK = Clock.fixed(NOW, ZoneOffset.UTC);
    static final String DAY = "2030-05-20";
    static final String DESCRIPTION = "Can someone help me understand Java inheritance?\nI am working on a fictional FOP assignment. 🐕";
    static final String PASSWORD = "Synthetic-Matching-42";

    public static void main(String[] args) throws Exception {
        run("polymorphic technical, academic, hackathon, and ride policies", ignored -> polymorphism());
        run("mandatory eligibility, exact skill matching, and fallback boundaries", ignored -> eligibility());
        run("active-range Fisher–Yates and seeded results", ignored -> shuffle());
        run("fairness prioritizes recent low counts and includes higher tiers when needed", ignored -> fairness());
        run("partial, zero, and primary-first outcomes", ignored -> outcomes());
        run("request validation, manual classification, and owned AI draft validation", ignored -> validation());
        run("durable idempotency, ownership, concurrent writes, and UTF-8 round trip", PhaseFourTests::transactions);
        run("request snapshot corruption, capacity, and exclusive ownership", PhaseFourTests::badSnapshots);
        run("failed saves leave memory, disk, and history intact", PhaseFourTests::failedSave);
        run("v3 student snapshots retain accounts and opt in only through preferences", PhaseFourTests::studentMigration);
        System.out.println("10 Phase 4 Java test groups passed.");
    }

    private static void polymorphism() throws Exception {
        RequestRepository repository = new RequestRepository(4);
        repository.add(create("t", technical("Java", "")));
        repository.add(create("a", academic("FYP guidance", false)));
        repository.add(create("h", hackathon("Developer", DAY, "IN_PERSON")));
        repository.add(create("r", ride(DAY, "09:00", "09:30", "UM_MAIN_GATE", "UNIVERSITY_LRT")));
        HelpRequest[] requests = repository.getAll();
        check(requests[0] instanceof TechnicalRequest && requests[1] instanceof AcademicRequest
                && requests[2] instanceof CompanionRequest && requests[3] instanceof CompanionRequest, "All subtypes in HelpRequest[]");
        Student technical = candidate("t", 80, 40, 0, "Java");
        Student academic = candidate("a", 2, 80, 0, "FYP guidance");
        Student hackathon = candidate("hack", 0, 0, 60, "Teamwork").withCollaborationPreferences(new CollaborationPreferences(
                CollaborationPreferences.Hackathon.parse(DAY, "developer", "ANY"), null));
        Student passenger = candidate("ride", 0, 0, 0, "Transport").withCollaborationPreferences(new CollaborationPreferences(
                null, CollaborationPreferences.Ride.parse(DAY, "08:45", "09:01", "UM_MAIN_GATE", "UNIVERSITY_LRT")));
        Student[] expected = {technical, academic, hackathon, passenger};
        for (int i = 0; i < requests.length; i++) {
            MatchResult result = engine(9).match(requests[i], expected, new CommittedRequest[0], NOW);
            check(Arrays.equals(result.getSelectedIds(), new String[]{expected[i].getStudentId()}), "Category " + i);
        }
        check(!create("computer", academic("FYP guidance", true)).meetsCategoryCriteria(academic), "Computing secondary threshold");
        check(!requests[2].meetsCategoryCriteria(candidate("no-consent", 90, 90, 100, "Developer")), "Hackathon opt-in required");
        check(!requests[2].meetsCategoryCriteria(hackathon.withCollaborationPreferences(new CollaborationPreferences(
                CollaborationPreferences.Hackathon.parse(DAY, "Designer", "IN_PERSON"), null))), "Required role must match");
        check(!requests[2].meetsCategoryCriteria(hackathon.withCollaborationPreferences(new CollaborationPreferences(
                CollaborationPreferences.Hackathon.parse(DAY, "Developer", "REMOTE"), null))), "Mode compatibility required");
        check(!requests[3].meetsCategoryCriteria(passenger.withCollaborationPreferences(new CollaborationPreferences(
                null, CollaborationPreferences.Ride.parse(DAY, "09:30", "10:00", "UM_MAIN_GATE", "UNIVERSITY_LRT")))), "Touching windows do not overlap");
        check(!requests[3].meetsCategoryCriteria(passenger.withCollaborationPreferences(new CollaborationPreferences(
                null, CollaborationPreferences.Ride.parse(DAY, "09:00", "09:30", "UNIVERSITY_LRT", "UM_MAIN_GATE")))), "Route direction matters");
        check(!requests[3].meetsCategoryCriteria(passenger.withCollaborationPreferences(new CollaborationPreferences(
                null, CollaborationPreferences.Ride.parse("2030-05-21", "09:00", "09:30", "UM_MAIN_GATE", "UNIVERSITY_LRT")))), "Date mismatch stays excluded");
    }

    private static void eligibility() throws Exception {
        HelpRequest request = create("technical", technical(" java \nOOP", "Git"));
        Student self = candidate("owner", 99, 99, 99, "Java", "OOP");
        Student unavailable = student("off", 99, 99, 99, false, true, true, "Java", "OOP");
        Student pending = student("pending", 99, 99, 99, true, false, true, "Java", "OOP");
        Student legacy = student("legacy", 99, 99, 99, true, true, false, "Java", "OOP");
        Student wrong = candidate("wrong", 100, 100, 100, "JavaScript", "OOP", "Git");
        Student secondary = candidate("secondary", 99, 39, 99, "Java", "OOP");
        Student essential = candidate("essential", 80, 40, 0, "JAVA", "oop");
        Student fallback = candidate("fallback", 70, 40, 0, "Java", "OOP");
        Student below = candidate("below", 69, 90, 0, "Java", "OOP");
        Student optionalOnly = candidate("optional-only", 100, 100, 100, "Git");
        MatchResult match = engine(1).match(request, new Student[]{self, unavailable, pending, legacy, wrong, secondary,
                essential, fallback, below, optionalOnly, null}, new CommittedRequest[0], NOW);
        check(Arrays.equals(match.getSelectedIds(), new String[]{"essential", "fallback"}), "Only mandatory matches are selected");
        check(match.getConsidered() == 10 && match.getPrimaryEligible() == 1 && match.getFallbackEligible() == 1, "Pool counts");
        check(match.usedFallback() && match.getOutcome() == MatchResult.Outcome.PARTIAL, "Correct tiers");
        CommittedRequest prior = new CommittedRequest(request, historical(request, NOW, "essential"), key());
        MatchResult later = engine(1).match(request, new Student[]{essential, fallback}, new CommittedRequest[]{prior}, NOW);
        check(Arrays.equals(later.getSelectedIds(), new String[]{"fallback"}), "A candidate selected for this request stays excluded");
        HelpRequest preferredOnly = create("preferred", technical("", "Java"));
        check(preferredOnly.meetsCategoryCriteria(essential) && !preferredOnly.meetsCategoryCriteria(wrong), "Preferred-only requests need relevant evidence");
    }

    private static void shuffle() throws Exception {
        Student[] initial = {candidate("a", 90, 50, 0, "Java"), candidate("b", 90, 50, 0, "Java"),
                candidate("c", 90, 50, 0, "Java")};
        for (int size = 0; size <= initial.length; size++) {
            Student[] work = Arrays.copyOf(initial, 5);
            MatchingEngine.fisherYates(work, size, new Random(5));
            for (int i = size; i < work.length; i++) {
                check(work[i] == (i < initial.length ? initial[i] : null), "Unused tail unchanged");
            }
            for (int i = 0; i < size; i++) {
                check(work[i] != null, "No null chosen");
                for (int j = 0; j < i; j++) check(work[i] != work[j], "No duplicates");
            }
        }
        boolean[] permutations = new boolean[27];
        for (int forLast = 0; forLast < 3; forLast++) {
            for (int forMiddle = 0; forMiddle < 2; forMiddle++) {
                Student[] work = initial.clone();
                MatchingEngine.fisherYates(work, 3, new FixedChoices(forLast, forMiddle));
                int code = (work[0].getStudentId().charAt(0) - 'a') * 9
                        + (work[1].getStudentId().charAt(0) - 'a') * 3 + work[2].getStudentId().charAt(0) - 'a';
                check(!permutations[code], "Each legal random pair produces a different permutation");
                permutations[code] = true;
            }
        }
        Student[] larger = {initial[0], initial[1], initial[2], candidate("d", 90, 50, 0, "Java"),
                candidate("e", 90, 50, 0, "Java")};
        HelpRequest request = create("random", technical("Java", ""));
        String[] first = engine(7).match(request, larger, new CommittedRequest[0], NOW).getSelectedIds();
        check(first.length == 3 && Arrays.equals(first, engine(7).match(request, larger, new CommittedRequest[0], NOW).getSelectedIds()),
                "Same seed yields same choices from more than three candidates");
    }

    private static void fairness() throws Exception {
        HelpRequest request = create("new", technical("Java", ""));
        Student[] candidates = {candidate("busy", 95, 60, 0, "Java"), candidate("middle", 95, 60, 0, "Java"),
                candidate("free-a", 95, 60, 0, "Java"), candidate("free-b", 95, 60, 0, "Java")};
        CommittedRequest[] history = {
                history("first", NOW.minus(Duration.ofDays(1)), "busy", "middle"),
                history("second", NOW.minus(Duration.ofDays(2)), "busy"),
                history("old", NOW.minus(Duration.ofDays(8)), "free-a"),
        };
        MatchResult result = engine(2).match(request, candidates, history, NOW);
        String[] picked = result.getSelectedIds();
        check(result.includes("free-a") && result.includes("free-b") && picked[2].equals("middle") && !result.includes("busy"),
                "Zero-load group first, then next eligible group");
        MatchResult onlyBusy = engine(2).match(request, new Student[]{candidates[0]}, history, NOW);
        check(onlyBusy.includes("busy"), "High counts do not permanently exclude");
        MatchResult reverseTie = engine(0).match(request, candidates, history, NOW);
        check(reverseTie.includes("free-a") && reverseTie.includes("free-b"), "Ties remain eligible for random order");
    }

    private static void outcomes() throws Exception {
        HelpRequest request = create("new", technical("Java", ""));
        Student primary = candidate("primary", 80, 40, 0, "Java");
        Student fallback = candidate("fallback", 71, 40, 0, "Java");
        Student fallbackTwo = candidate("fallback-2", 70, 40, 0, "Java");
        CommittedRequest[] prior = {history("prev", NOW.minusSeconds(60), "primary")};
        MatchResult full = engine(8).match(request, new Student[]{fallback, fallbackTwo, primary}, prior, NOW);
        check(full.getOutcome() == MatchResult.Outcome.FULL && full.getSelectedIds()[0].equals("primary")
                && full.getSelectedTiers()[0] == MatchResult.Tier.PRIMARY, "Primary first despite fairness history");
        MatchResult partial = engine(8).match(request, new Student[]{primary}, prior, NOW);
        check(partial.getOutcome() == MatchResult.Outcome.PARTIAL && !partial.usedFallback(), "One eligible candidate saves normally");
        MatchResult none = engine(8).match(request, new Student[0], prior, NOW);
        check(none.getOutcome() == MatchResult.Outcome.NO_MATCH && none.getSelectedCount() == 0, "Empty candidate pool");
    }

    private static void validation() throws Exception {
        expect(InvalidInputException.class, () -> RequestForm.checkDescription("   "));
        expect(InvalidInputException.class, () -> RequestForm.checkDescription("x".repeat(5001)));
        expect(InvalidInputException.class, () -> technical("Java\n java", "").validate(true));
        expect(InvalidInputException.class, () -> technical("", "").validate(true));
        expect(InvalidInputException.class, () -> ride(DAY, "09:00", "09:30", "Private apartment", "UNIVERSITY_LRT").validate(true));
        expect(InvalidInputException.class, () -> hackathon("Developer", "", "ANY").validate(true));
        expect(InvalidInputException.class, () -> RequestJson.readForm(Json.parseDocument("{\"category\":\"SPORT\",\"title\":\"X\",\"description\":\"Y\"}")));
        RequestClassifier unavailable = new RequestClassifier(null, CLOCK, 5);
        expect(AiException.class, () -> unavailable.classify("a", DESCRIPTION));
        check(unavailable.source("a", "", RequestCategory.TECHNICAL) == ClassificationSource.MANUAL, "Manual when AI unavailable");
        RequestClassifier classifier = new RequestClassifier(fixture(), CLOCK, 5);
        RequestClassifier.Draft draft = classifier.classify("a", DESCRIPTION);
        check(draft.details().essentialSkills().equals("Java\nOOP"), "Structured required skills");
        check(classifier.source("a", draft.id(), RequestCategory.TECHNICAL) == ClassificationSource.AI_ASSISTED, "Owned interpretation");
        check(classifier.source("a", draft.id(), RequestCategory.ACADEMIC) == ClassificationSource.MANUAL, "Category correction is manual");
        expect(RecordNotFoundException.class, () -> classifier.source("b", draft.id(), RequestCategory.TECHNICAL));
        AiException limit = expect(AiException.class, () -> classifier.classify("a", DESCRIPTION));
        check(limit.getKind() == AiException.Kind.RATE_LIMITED, "Classification cooldown");
        for (String marker : new String[]{"bad AI output", "unknown category", "missing fields"}) {
            check(expect(AiException.class, () -> new RequestClassifier(fixture(), CLOCK, 5)
                    .classify("a", DESCRIPTION + marker)).getKind() == AiException.Kind.INVALID_RESPONSE, "Invalid AI output " + marker);
        }
    }

    private static void transactions(Path folder) throws Exception {
        AccountService accounts = accounts(folder.resolve("students.txt"));
        String a = register(accounts, "LOCAL-11");
        String b = helper(accounts, "LOCAL-12");
        RequestFileStore store = new RequestFileStore(folder.resolve("requests.txt"));
        RequestClassifier classifier = new RequestClassifier(fixture(), CLOCK, 10);
        RequestService service = service(accounts, store, classifier, 10);
        RequestClassifier.Draft draft = classifier.classify(a, DESCRIPTION);
        String key = key();

        RequestService.Commit[] results = new RequestService.Commit[2];
        AtomicReference<Throwable> failure = new AtomicReference<>();
        CountDownLatch start = new CountDownLatch(1);
        Thread[] threads = new Thread[2];
        for (int i = 0; i < threads.length; i++) {
            int index = i;
            threads[i] = new Thread(() -> {
                try {
                    start.await();
                    results[index] = service.submit(a, key, draft.id(), draft.details());
                } catch (Throwable error) {
                    failure.compareAndSet(null, error);
                }
            });
            threads[i].start();
        }
        start.countDown();
        for (Thread thread : threads) thread.join(5000);
        if (failure.get() != null) throw new AssertionError("Concurrent submission", failure.get());
        CommittedRequest committed = results[0].record();
        check(results[0].created() != results[1].created() && committed == results[1].record(), "Two submissions produce one commit");
        check(service.list(a).length == 1 && service.list(b).length == 0 && committed.match().includes(b), "Ownership and saved result");
        expect(RecordNotFoundException.class, () -> service.get(b, committed.request().getRequestId()));
        String stored = Files.readString(folder.resolve("requests.txt"));
        service.get(a, committed.request().getRequestId());
        service.list(a);
        check(Files.readString(folder.resolve("requests.txt")).equals(stored), "Reads leave persisted history alone");

        RequestService restarted = service(accounts, store, new RequestClassifier(null, CLOCK, 10), 10);
        CommittedRequest restored = restarted.get(a, committed.request().getRequestId());
        check(restored.request().getDescription().equals(DESCRIPTION) && restored.match().includes(b)
                && restored.match().getId().equals(committed.match().getId()), "Unicode multiline request and match survive restart");
        check(!restarted.submit(a, key, draft.id(), draft.details()).created(), "Retry succeeds even after draft was consumed and service restarted");
        expect(DuplicateRecordException.class, () -> restarted.submit(a, key, "", technical("Java", "")));

        String[] extra = {helper(accounts, "LOCAL-13"), helper(accounts, "LOCAL-14"), helper(accounts, "LOCAL-15")};
        RequestService multi = service(accounts, new RequestFileStore(folder.resolve("multiple.txt")),
                new RequestClassifier(null, CLOCK, 10), 10);
        CountDownLatch startDistinct = new CountDownLatch(1);
        for (int i = 0; i < threads.length; i++) {
            int index = i;
            threads[i] = new Thread(() -> {
                try {
                    startDistinct.await();
                    results[index] = multi.submit(a, key(), "", technical("Java", ""));
                } catch (Throwable error) {
                    failure.compareAndSet(null, error);
                }
            });
            threads[i].start();
        }
        startDistinct.countDown();
        for (Thread thread : threads) thread.join(5000);
        if (failure.get() != null) throw new AssertionError("Concurrent different requests", failure.get());
        check(multi.list(a).length == 2, "Both concurrent requests committed");
        for (String id : new String[]{b, extra[0], extra[1], extra[2]}) {
            check(results[0].record().match().includes(id) || results[1].record().match().includes(id),
                    "Second transaction saw the committed selection counts and included the omitted candidate");
        }
    }

    private static void badSnapshots(Path folder) throws Exception {
        AccountService accounts = accounts(folder.resolve("students.txt"));
        String owner = register(accounts, "LOCAL-11");
        Path file = folder.resolve("requests.txt");
        RequestFileStore store = new RequestFileStore(file);
        RequestService service = service(accounts, store, new RequestClassifier(null, CLOCK, 10), 2);
        service.submit(owner, key(), "", technical("Java", ""));
        service.submit(owner, key(), "", technical("Git", ""));
        expect(RepositoryFullException.class, () -> service.submit(owner, key(), "", technical("Testing", "")));
        expect(DataPersistenceException.class, () -> store.load(1));
        try (var lock = store.acquireOwnership()) {
            expect(DataPersistenceException.class, store::acquireOwnership);
        }
        String snapshot = Files.readString(file);
        Files.writeString(file, snapshot + snapshot.lines().skip(1).findFirst().orElseThrow() + "\n");
        expect(DataPersistenceException.class, () -> store.load(3));
        Files.writeString(file, snapshot.replace("\"status\":\"OPEN\"", "\"status\":\"MATCHED\""));
        expect(DataPersistenceException.class, () -> store.load(3));
    }

    private static void failedSave(Path folder) throws Exception {
        AccountService accounts = accounts(folder.resolve("students.txt"));
        String owner = register(accounts, "LOCAL-11");
        helper(accounts, "LOCAL-12");
        Path directory = folder.resolve("requests");
        Path file = directory.resolve("requests.txt");
        RequestFileStore store = new RequestFileStore(file);
        RequestService service = service(accounts, store, new RequestClassifier(null, CLOCK, 10), 10);
        CommittedRequest prior = service.submit(owner, key(), "", technical("Java", "")).record();
        String bytes = Files.readString(file);
        String retryKey = key();

        Path backup = folder.resolve("backup");
        Files.move(directory, backup);
        Files.writeString(directory, "block");
        try {
            expect(DataPersistenceException.class, () -> service.submit(owner, retryKey, "", technical("Java", "")));
            check(Arrays.equals(service.list(owner), new CommittedRequest[]{prior}), "Neither result nor matching history was published");
            check(Files.readString(backup.resolve("requests.txt")).equals(bytes), "Previous data intact");
        } finally {
            Files.delete(directory);
            Files.move(backup, directory);
        }
        check(service.submit(owner, retryKey, "", technical("Java", "")).created() && store.load(10).getCommitted().length == 2,
                "Retry adds one match and one history record");
    }

    private static void studentMigration(Path folder) throws Exception {
        Path file = folder.resolve("students.txt");
        AccountService current = accounts(file);
        String id = helper(current, "LOCAL-12");
        String[] row = Files.readAllLines(file).get(1).split("\t", -1);
        String[] v3 = new String[row.length - 8];
        System.arraycopy(row, 0, v3, 0, 21);
        System.arraycopy(row, 29, v3, 21, row.length - 29);
        Files.writeString(file, "retriever-students-v3\n" + String.join("\t", v3) + "\n");
        AccountService migrated = accounts(file);
        Student student = migrated.authenticate("LOCAL-12", PASSWORD);
        check(student.getStudentId().equals(id) && student.isAvailable() && student.getCapabilityProfile().getSource() == ProfileSource.MANUAL
                && student.getCollaborationPreferences().equals(CollaborationPreferences.NONE), "v3 loaded with explicit opt-out");
        CollaborationPreferences preferences = new CollaborationPreferences(
                CollaborationPreferences.Hackathon.parse(DAY, "Developer", "ANY"),
                CollaborationPreferences.Ride.parse(DAY, "08:30", "09:30", "UM_MAIN_GATE", "UNIVERSITY_LRT"));
        migrated.updateCollaboration(id, preferences);
        check(accounts(file).findById(id).getCollaborationPreferences().equals(preferences), "v4 preserves preferences and previous profile");
    }

    static RequestForm technical(String essential, String preferred) {
        return new RequestForm(RequestCategory.TECHNICAL, "Java concepts", DESCRIPTION, essential, preferred,
                "", "", false, "", "", "", "", "", "", "", "", "");
    }

    private static RequestForm academic(String tag, boolean computing) {
        return new RequestForm(RequestCategory.ACADEMIC, "Academic guidance", DESCRIPTION, tag, "", "", "FYP", computing,
                "", "", "", "", "", "", "", "", "");
    }

    private static RequestForm hackathon(String role, String day, String mode) {
        return new RequestForm(RequestCategory.COMPANION, "Campus hackathon", DESCRIPTION, "", "", "", "", false,
                "HACKATHON_TEAM", "Campus event", role, mode, day, "", "", "", "");
    }

    private static RequestForm ride(String day, String from, String until, String pickup, String destination) {
        return new RequestForm(RequestCategory.COMPANION, "Campus ride", DESCRIPTION, "", "", "", "", false,
                "RIDE_SHARING", "", "", "", day, from, until, pickup, destination);
    }

    static AccountService accounts(Path path) throws Exception {
        return new AccountService(new StudentFileStore(path), 10, Pattern.compile(AccountService.DEFAULT_MATRIC_PATTERN));
    }

    static String register(AccountService accounts, String matric) throws Exception {
        return accounts.register("Fictional Student", matric, "Computing", 2, PASSWORD, PASSWORD).getStudentId();
    }

    static String helper(AccountService accounts, String matric) throws Exception {
        String id = register(accounts, matric);
        CapabilityProfile profile = new CapabilityProfile(90, 60, 70, new String[]{"Java", "OOP"}, true,
                ProfileSource.MANUAL, new CapabilityProfile.Notes("Technical", "Academic", "Companion", "Summary"), NOW);
        accounts.saveConfirmedProfile(id, profile);
        accounts.updateAvailability(id, true);
        return id;
    }

    static RequestService service(AccountService accounts, RequestFileStore store, RequestClassifier classifier, int capacity) throws Exception {
        return new RequestService(accounts, store, classifier, engine(3), CLOCK, capacity);
    }

    static AiProvider fixture() {
        return new AiProvider() {
            @Override public String analyze(String description) { throw new UnsupportedOperationException(); }
            @Override public String classifyRequest(String description) {
                String result = modelOutput();
                if (description.contains("bad AI output")) return "not JSON";
                if (description.contains("unknown category")) return result.replace("TECHNICAL", "OTHER");
                if (description.contains("missing fields")) return "{\"category\":\"TECHNICAL\"}";
                return result;
            }
        };
    }

    private static String modelOutput() {
        return """
                {"category":"TECHNICAL","title":"Java polymorphism","essentialSkills":["Java","OOP"],"preferredSkills":[],
                 "summary":"Conceptual guidance.","academicTopic":"","computingRelated":false,"companionType":"",
                 "eventName":"","role":"","mode":"","date":"","startTime":"","endTime":"","pickup":"","destination":""}
                """;
    }

    private static HelpRequest create(String id, RequestForm form) throws Exception {
        return HelpRequest.create(id, "owner", form, ClassificationSource.MANUAL, NOW);
    }

    private static MatchResult historical(HelpRequest request, Instant when, String... ids) throws Exception {
        MatchResult.Tier[] tiers = new MatchResult.Tier[ids.length];
        Arrays.fill(tiers, MatchResult.Tier.PRIMARY);
        return new MatchResult(UUID.randomUUID().toString(), request.getRequestId(), when, MatchingPolicy.VERSION,
                ids.length, ids.length, 0, ids, tiers);
    }

    private static CommittedRequest history(String id, Instant when, String... ids) throws Exception {
        HelpRequest request = HelpRequest.create(id, "prior-owner", technical("Java", ""), ClassificationSource.MANUAL, when);
        request.markMatched();
        return new CommittedRequest(request, historical(request, when, ids), key());
    }

    private static MatchingEngine engine(long seed) { return new MatchingEngine(new Random(seed), MatchingPolicy.HISTORY_WINDOW); }
    static String key() { return UUID.randomUUID().toString(); }

    private static Student candidate(String id, int tech, int academic, int companion, String... tags) throws Exception {
        return student(id, tech, academic, companion, true, true, true, tags);
    }

    private static Student student(String id, int tech, int academic, int companion, boolean available, boolean confirmed,
                                   boolean usable, String... tags) throws Exception {
        ProfileSource source = confirmed ? ProfileSource.DEMO : ProfileSource.PENDING;
        CapabilityProfile profile = new CapabilityProfile(tech, academic, companion, tags, confirmed, source, CapabilityProfile.Notes.EMPTY, null);
        PasswordCredential credential = usable ? new PasswordCredential(600_000, new byte[16], new byte[32]) : null;
        return new Student(id, "M-" + id, "Fictional", 2, "Computing", profile, available, credential, true);
    }

    private static void run(String name, FileAction action) throws Exception {
        Path folder = Files.createTempDirectory("retriever-phase-four-");
        try {
            action.run(folder);
            System.out.println("PASS " + name);
        } finally {
            try (var paths = Files.walk(folder)) {
                for (Path path : paths.sorted(Comparator.reverseOrder()).toArray(Path[]::new)) Files.delete(path);
            }
        }
    }

    static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    private static <T extends Exception> T expect(Class<T> kind, Action action) throws Exception {
        try {
            action.run();
        } catch (Exception cause) {
            if (kind.isInstance(cause)) return kind.cast(cause);
            throw new AssertionError("Expected " + kind.getSimpleName(), cause);
        }
        throw new AssertionError("Expected " + kind.getSimpleName());
    }

    private static final class FixedChoices extends Random {
        private final int[] values;
        private int next;
        private FixedChoices(int... values) { this.values = values; }
        @Override public int nextInt(int bound) {
            int selected = values[next++];
            if (selected < 0 || selected >= bound) throw new AssertionError("Invalid shuffle range.");
            return selected;
        }
    }

    @FunctionalInterface private interface Action { void run() throws Exception; }
    @FunctionalInterface private interface FileAction { void run(Path path) throws Exception; }
}
