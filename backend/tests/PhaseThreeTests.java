import exception.AiException;
import exception.DataPersistenceException;
import exception.InvalidInputException;
import exception.ProfileProposalException;
import model.CapabilityProfile;
import model.ProfileProposal;
import model.ProfileSource;
import model.Student;
import repository.StudentFileStore;
import service.AccountService;
import service.OnboardingService;
import service.ai.AiConfiguration;
import service.ai.AiProfileOutput;
import service.ai.AiProvider;
import service.ai.PhaseThreeProviderTests;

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
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;

public final class PhaseThreeTests {
    private static final String DESCRIPTION = "I wrote a Java study planner, debugged it with classmates, and volunteered for a campus hackathon.";
    private static final String PASSWORD = "Synthetic-Onboarding-42";
    private static final Duration LIFETIME = Duration.ofMinutes(15);
    private static final String VALID_OUTPUT = PhaseThreeProviderTests.validOutput(false);

    public static void main(String[] args) throws Exception {
        run("validated structured AI output and all three dimensions", ignored -> validOutput());
        run("invalid AI JSON, fields, ranges, tags, text, and size", ignored -> invalidOutput());
        run("description bounds, provider availability, and per-user cooldown", PhaseThreeTests::inputAndCooldown);
        run("AI timeout and provider failure preserve the saved profile", PhaseThreeTests::providerFailure);
        run("owner-only proposal lifecycle, expiry, discard, and regeneration", PhaseThreeTests::proposalLifecycle);
        run("manual scores are validated and stored with manual provenance", PhaseThreeTests::manualPersistence);
        run("confirmed AI profile and original account survive restart", PhaseThreeTests::aiPersistence);
        run("failed confirmation keeps both the committed snapshot and live account", PhaseThreeTests::failedSave);
        run("in-flight analysis permits account edits and cannot replace a newer proposal", PhaseThreeTests::inFlight);
        run("v1 and v2 snapshots preserve students, profiles, and credentials", PhaseThreeTests::oldSnapshots);
        System.out.println("10 Phase 3 Java test groups passed.");
    }

    private static void validOutput() throws Exception {
        CapabilityProfile result = AiProfileOutput.parse(VALID_OUTPUT);
        check(result.getSource() == ProfileSource.AI_ESTIMATED && !result.isConfirmed(), "AI proposal provenance");
        check(result.getTechnicalScore() == 72 && result.getAcademicScore() == 58 && result.getCompanionScore() == 66,
                "All three scores");
        check(Arrays.equals(result.getSkillTags(), new String[] {"Java", "Peer tutoring"}), "Skill tags");
        check(result.getNotes().technicalReason().contains("Java") && !result.getNotes().summary().isBlank(), "Profile notes");
    }

    private static void invalidOutput() throws Exception {
        String[] invalid = {
            "not JSON", "[]", VALID_OUTPUT.replace("\"technicalScore\":72,", ""),
            VALID_OUTPUT.replace("72", "72.0"), VALID_OUTPUT.replace("72", "7.2e1"),
            VALID_OUTPUT.replace("72", "\"72\""), VALID_OUTPUT.replace("72", "101"), VALID_OUTPUT.replace("72", "-1"),
            VALID_OUTPUT.replace("[\"Java\",\"Peer tutoring\"]", "[\"Java\",\" java \"]"),
            VALID_OUTPUT.replace("[\"Java\",\"Peer tutoring\"]", "[17]"),
            VALID_OUTPUT.replace("[\"Java\",\"Peer tutoring\"]", "[\"" + "J".repeat(41) + "\"]"),
            VALID_OUTPUT.replace("[\"Java\",\"Peer tutoring\"]", "[" + "\"test\",".repeat(20) + "\"extra\"]"),
            VALID_OUTPUT.replace("Described a Java project.", "X".repeat(401)),
            VALID_OUTPUT.replace("Experience summary for the test fixture.", "X".repeat(501)),
            VALID_OUTPUT.replace("Described a Java project.", ""),
            VALID_OUTPUT.replace("\"technicalScore\":72", "\"technicalScore\":72,\"studentId\":\"forged\""),
            " ".repeat(16_385) + VALID_OUTPUT
        };
        for (int i = 0; i < invalid.length; i++) {
            int index = i;
            AiException failure = expect(AiException.class, () -> AiProfileOutput.parse(invalid[index]));
            check(failure.getKind() == AiException.Kind.INVALID_RESPONSE, "Invalid fixture " + index);
        }
    }

    private static void inputAndCooldown(Path file) throws Exception {
        AccountService accounts = accounts(file);
        String one = register(accounts, "LOCAL-11");
        String other = register(accounts, "LOCAL-12");
        MutableClock clock = new MutableClock();
        AtomicInteger calls = new AtomicInteger();
        OnboardingService service = new OnboardingService(accounts, description -> {
            calls.incrementAndGet();
            return VALID_OUTPUT;
        }, 10, clock, Duration.ofSeconds(8), LIFETIME);
        expect(InvalidInputException.class, () -> service.analyze(one, "X".repeat(49) + " !?"));
        expect(InvalidInputException.class, () -> service.analyze(one, "X".repeat(12_001)));
        check(calls.get() == 0, "Invalid input stays local");
        service.analyze(one, "X".repeat(11_998) + "🐕\n");
        AiException flooded = expect(AiException.class, () -> service.analyze(one, DESCRIPTION));
        check(flooded.getKind() == AiException.Kind.RATE_LIMITED, "Cooldown is per user");
        service.analyze(other, DESCRIPTION);
        clock.advance(Duration.ofSeconds(8));
        service.analyze(one, DESCRIPTION);
        check(calls.get() == 3, "Valid attempts reach provider");

        check(AiConfiguration.create(null, null, null) == null, "Missing key disables provider");
        expect(IllegalArgumentException.class, () -> AiConfiguration.create("local-test-only", "http://localhost", "example"));
        expect(IllegalArgumentException.class, () -> AiConfiguration.create("local-test-only", "https://example.com?x=1", "example"));
        OnboardingService disabled = service(accounts, null, clock);
        check(!disabled.isAiConfigured(), "Safe AI status");
        check(expect(AiException.class, () -> disabled.analyze(one, DESCRIPTION)).getKind() == AiException.Kind.UNAVAILABLE,
                "Missing config returns unavailable");
        check(disabled.manual(one, 2, 1, 0, "").profile().getSource() == ProfileSource.MANUAL, "Fallback still works");
    }

    private static void providerFailure(Path file) throws Exception {
        AccountService accounts = accounts(file);
        String student = register(accounts, "LOCAL-11");
        MutableClock clock = new MutableClock();
        OnboardingService baseline = service(accounts, null, clock);
        Student existing = baseline.confirm(student, baseline.manual(student, 2, 1, 0, "Git").id());
        String snapshot = Files.readString(file);
        for (AiException.Kind kind : new AiException.Kind[] {AiException.Kind.TIMEOUT, AiException.Kind.UNAVAILABLE}) {
            OnboardingService failing = service(accounts, text -> { throw new AiException(kind, "Controlled failure."); }, clock);
            check(expect(AiException.class, () -> failing.analyze(student, DESCRIPTION)).getKind() == kind, "Provider error");
        }
        check(accounts.findById(student) == existing && Files.readString(file).equals(snapshot), "Saved profile retained");
    }

    private static void proposalLifecycle(Path file) throws Exception {
        AccountService accounts = accounts(file);
        String owner = register(accounts, "LOCAL-11");
        String other = register(accounts, "LOCAL-12");
        MutableClock clock = new MutableClock();
        OnboardingService service = service(accounts, description -> VALID_OUTPUT, clock);
        ProfileProposal first = service.analyze(owner, DESCRIPTION);
        check(first.ownerId().equals(owner) && !accounts.findById(owner).getCapabilityProfile().isConfirmed(), "Draft only");
        check(expect(ProfileProposalException.class, () -> service.confirm(other, first.id())).getKind()
                == ProfileProposalException.Kind.NOT_FOUND, "Foreign proposal rejected");
        expect(ProfileProposalException.class, () -> service.confirm(owner, "invalid"));

        ProfileProposal second = service.analyze(owner, DESCRIPTION + " I also wrote a Python utility.");
        check(!first.id().equals(second.id()), "Regeneration publishes a new ID");
        expect(ProfileProposalException.class, () -> service.confirm(owner, first.id()));
        service.discard(owner, second.id());
        expect(ProfileProposalException.class, () -> service.confirm(owner, second.id()));

        ProfileProposal expiring = service.analyze(owner, DESCRIPTION);
        clock.advance(LIFETIME);
        check(expect(ProfileProposalException.class, () -> service.confirm(owner, expiring.id())).getKind()
                == ProfileProposalException.Kind.EXPIRED, "Expiry boundary");
        check(!accounts.findById(owner).getCapabilityProfile().isConfirmed()
                && !accounts.findById(other).getCapabilityProfile().isConfirmed(), "Accounts unchanged");
    }

    private static void manualPersistence(Path file) throws Exception {
        AccountService accounts = accounts(file);
        String student = register(accounts, "LOCAL-11");
        MutableClock clock = new MutableClock();
        OnboardingService service = service(accounts, null, clock);
        expect(InvalidInputException.class, () -> service.manual(student, 5, 1, 1, "Git"));
        expect(InvalidInputException.class, () -> service.manual(student, 1, 1, 1, "Java\n java "));
        ProfileProposal proposal = service.manual(student, 0, 2, 4, "Java\n\nGit");
        check(proposal.profile().getTechnicalScore() == 10 && proposal.profile().getAcademicScore() == 50
                && proposal.profile().getCompanionScore() == 90 && proposal.profile().getSkillCount() == 2,
                "Manual levels are translated in Java");
        service.confirm(student, proposal.id());
        CapabilityProfile restored = accounts(file).authenticate("LOCAL-11", PASSWORD).getCapabilityProfile();
        check(restored.isConfirmed() && restored.getSource() == ProfileSource.MANUAL
                && restored.getNotes().summary().contains("selected experience levels")
                && restored.getLastUpdated().equals(clock.instant()), "Manual confirmation persists");
    }

    private static void aiPersistence(Path file) throws Exception {
        AccountService accounts = accounts(file);
        String student = register(accounts, "LOCAL-11");
        accounts.updateAvailability(student, true);
        MutableClock clock = new MutableClock();
        OnboardingService service = service(accounts, description -> VALID_OUTPUT, clock);
        ProfileProposal proposal = service.analyze(student, DESCRIPTION);
        check(!Files.readString(file).contains(proposal.id()) && !Files.readString(file).contains(DESCRIPTION), "Draft and raw text stay out of TXT");
        service.confirm(student, proposal.id());
        expect(ProfileProposalException.class, () -> service.confirm(student, proposal.id()));
        Student user = accounts(file).authenticate("LOCAL-11", PASSWORD);
        CapabilityProfile profile = user.getCapabilityProfile();
        check(user.getStudentId().equals(student) && user.isAvailable(), "Original account preserved");
        check(profile.getSource() == ProfileSource.AI_ESTIMATED && profile.isConfirmed()
                && profile.getNotes().equals(proposal.profile().getNotes())
                && Arrays.equals(profile.getSkillTags(), proposal.profile().getSkillTags())
                && profile.getLastUpdated().equals(clock.instant()), "AI profile round trip");
    }

    private static void failedSave(Path rootFile) throws Exception {
        Path directory = rootFile.resolveSibling("owned-data");
        Path file = directory.resolve("students.txt");
        AccountService accounts = accounts(file);
        String student = register(accounts, "LOCAL-11");
        OnboardingService service = service(accounts, null, new MutableClock());
        Student baseline = service.confirm(student, service.manual(student, 1, 1, 1, "Java").id());
        ProfileProposal next = service.manual(student, 4, 4, 3, "Git");
        String saved = Files.readString(file);
        Path held = directory.resolveSibling("backup");
        Files.move(directory, held);
        Files.writeString(directory, "An ordinary file blocks directory creation.");
        try {
            expect(DataPersistenceException.class, () -> service.confirm(student, next.id()));
            check(accounts.findById(student) == baseline, "Live profile unchanged");
            check(Files.readString(held.resolve("students.txt")).equals(saved), "Previous snapshot intact");
        } finally {
            Files.delete(directory);
            Files.move(held, directory);
        }
        check(service.confirm(student, next.id()).getCapabilityProfile().getTechnicalScore() == 90, "Same proposal can be retried");
    }

    private static void inFlight(Path file) throws Exception {
        AccountService accounts = accounts(file);
        String student = register(accounts, "LOCAL-11");
        CountDownLatch inProvider = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        OnboardingService service = service(accounts, description -> {
            inProvider.countDown();
            try {
                if (!release.await(5, TimeUnit.SECONDS)) throw new AssertionError("Provider was never released");
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                throw new AssertionError(exception);
            }
            return VALID_OUTPUT;
        }, new MutableClock());
        AtomicReference<Throwable> outcome = new AtomicReference<>();
        Thread worker = new Thread(() -> {
            try {
                service.analyze(student, DESCRIPTION);
            } catch (Throwable error) {
                outcome.set(error);
            }
        });
        worker.start();
        ProfileProposal replacement;
        try {
            check(inProvider.await(5, TimeUnit.SECONDS), "Provider entered");
            accounts.updateAvailability(student, true);
            replacement = service.manual(student, 2, 3, 1, "Git");
        } finally {
            release.countDown();
            worker.join(5_000);
        }
        check(outcome.get() instanceof ProfileProposalException error
                && error.getKind() == ProfileProposalException.Kind.SUPERSEDED, "Late AI result discarded");
        check(service.confirm(student, replacement.id()).isAvailable(), "Account edit and later proposal both survived");
    }

    private static void oldSnapshots(Path file) throws Exception {
        Path v1 = file.resolveSibling("v1.txt");
        String old = "retriever-students-v1\nlegacy\tOLD-101\tLegacy Student\t3\tComputing\ttrue\t40\t61\t38\ttrue\tGit\n";
        Files.writeString(v1, old);
        CapabilityProfile legacy = accounts(v1).findById("legacy").getCapabilityProfile();
        check(legacy.getSource() == ProfileSource.LEGACY && legacy.getAcademicScore() == 61
                && Files.readString(v1).equals(old), "v1 remains readable and unmodified");

        AccountService current = accounts(file);
        String id = register(current, "LOCAL-11");
        String[] fields = Files.readAllLines(file).get(1).split("\t", -1);
        fields[6] = "91";
        fields[9] = "true";
        fields[14] = "true";
        String v2 = "retriever-students-v2\n" + String.join("\t", Arrays.copyOf(fields, 15)) + "\tGit\n";
        Files.writeString(file, v2);
        AccountService migrated = accounts(file);
        Student demo = migrated.authenticate("LOCAL-11", PASSWORD);
        check(demo.isDemo() && demo.getCapabilityProfile().getSource() == ProfileSource.DEMO
                && demo.getCapabilityProfile().getTechnicalScore() == 91 && Files.readString(file).equals(v2),
                "v2 demo provenance and original credentials");
        migrated.updateAvailability(id, true);
        Student restored = accounts(file).authenticate("LOCAL-11", PASSWORD);
        check(restored.isAvailable() && restored.getCapabilityProfile().getSource() == ProfileSource.DEMO
                && restored.getCapabilityProfile().getSkillTags()[0].equals("Git")
                && Files.readString(file).startsWith("retriever-students-v4\n"), "v2 migration retains all previous fields");
    }

    private static AccountService accounts(Path file) throws Exception {
        return new AccountService(new StudentFileStore(file), 10, Pattern.compile(AccountService.DEFAULT_MATRIC_PATTERN));
    }

    private static String register(AccountService service, String matric) throws Exception {
        return service.register("Fictional Student", matric, "Computer Science", 2, PASSWORD, PASSWORD).getStudentId();
    }

    private static OnboardingService service(AccountService accounts, AiProvider provider, Clock clock) {
        return new OnboardingService(accounts, provider, 10, clock, Duration.ZERO, LIFETIME);
    }

    private static void run(String name, FileAction action) throws Exception {
        Path temporary = Files.createTempDirectory("retriever-phase-three-");
        try {
            action.run(temporary.resolve("students.txt"));
            System.out.println("PASS " + name);
        } finally {
            try (var paths = Files.walk(temporary)) {
                for (Path path : paths.sorted(Comparator.reverseOrder()).toArray(Path[]::new)) Files.delete(path);
            }
        }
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

    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    private static final class MutableClock extends Clock {
        private Instant now = Instant.parse("2026-01-01T00:00:00Z");
        void advance(Duration duration) { now = now.plus(duration); }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return Clock.fixed(now, zone); }
        @Override public Instant instant() { return now; }
    }

    @FunctionalInterface private interface FileAction { void run(Path file) throws Exception; }
    @FunctionalInterface private interface Action { void run() throws Exception; }
}
