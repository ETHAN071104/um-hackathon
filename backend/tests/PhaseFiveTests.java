import exception.AiException;
import exception.DataPersistenceException;
import exception.InvalidInputException;
import exception.LifecycleException;
import exception.RecordNotFoundException;
import model.CapabilityProfile;
import model.ClassificationSource;
import model.CollaborationPreferences;
import model.CommittedRequest;
import model.Invitation;
import model.InvitationStatus;
import model.HelpRequest;
import model.MatchingPolicy;
import model.ProfileSource;
import model.RequestCategory;
import model.RequestForm;
import model.RequestStatus;
import model.RequestSummary;
import model.StudentResponse;
import repository.RequestFileStore;
import service.AccountService;
import service.LifecyclePolicy;
import service.MatchingEngine;
import service.RequestClassifier;
import service.RequestLifecycleService;
import service.RequestService;
import service.RequestSummaryService;
import service.ai.AiProvider;
import util.Json;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.Random;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

public final class PhaseFiveTests {
    static final String FIRST = "Use a parent Java reference and override a method in the child. 🐕\nThen call it from the parent reference.";
    static final String SECOND = "Compare the declared reference type with the runtime object type, and add an override annotation.";
    static final String THIRD = "Test a different child implementation in the same loop to observe dynamic method dispatch.";
    static final String DAY = "2030-05-20";
    private static final RequestLifecycleService.Action ACCEPT = RequestLifecycleService.Action.ACCEPT;
    private static final RequestLifecycleService.Action DECLINE = RequestLifecycleService.Action.DECLINE;
    private static final RequestLifecycleService.Action READ = RequestLifecycleService.Action.READ;

    public static void main(String[] args) throws Exception {
        run("initial invitations, unread counts, ownership, idempotent decisions", PhaseFiveTests::invitations);
        run("expiration, withdrawal, and cancellation release workload", PhaseFiveTests::expiration);
        run("workload screening and bounded replacements keep prior selections and responses", PhaseFiveTests::replacements);
        run("concurrent accept and decline commit a single valid decision", PhaseFiveTests::concurrentDecisions);
        run("Technical and Academic responses require acceptance and reject duplicates or invalid data", PhaseFiveTests::responses);
        run("one-, two-, and three-response summaries, reference validation and outdated detection", PhaseFiveTests::summaries);
        run("AI unavailable, timed out, or invalid leaves original responses and previous summary intact", PhaseFiveTests::failedProvider);
        run("in-flight summary yields to a new response and rejects parallel generation", PhaseFiveTests::staleSummary);
        run("Hackathon mutual consent, authorization, capped collaborators and restart", PhaseFiveTests::hackathon);
        run("Ride mutual consent rechecks route, date and time, and closes remaining invitations", PhaseFiveTests::ride);
        run("v1 snapshot reload and explicit eligibility-checked activation", PhaseFiveTests::migration);
        run("failed writes and malformed references preserve request snapshot integrity", PhaseFiveTests::persistenceFailure);
        System.out.println("12 Phase 5 Java test groups passed.");
    }

    private static void invitations(Path folder) throws Exception {
        World w = new World(folder, LifecyclePolicy.DEFAULT);
        String owner = w.owner(), helper = w.helper(2), outsider = w.owner(3);
        CommittedRequest record = w.submit(owner, technical("Java"));
        Invitation invite = record.lifecycle().invitations()[0];
        check(record.match().includes(helper) && invite.helperId().equals(helper) && w.life.inbox(outsider).length == 0, "Actual selected helper only");
        check(w.life.unread(helper) == 1, "Persisted invitation is unread");
        expect(RecordNotFoundException.class, () -> w.life.act(outsider, invite.id(), ACCEPT));
        expect(RecordNotFoundException.class, () -> w.life.act(owner, invite.id(), DECLINE));
        w.life.act(helper, invite.id(), READ);
        w.life.act(helper, invite.id(), READ);
        check(w.life.unread(helper) == 0 && w.store.load(10).findOwned(owner, id(record)).lifecycle().findInvitation(invite.id()).readAt() != null,
                "Read is idempotent and persisted");
        w.life.act(helper, invite.id(), ACCEPT);
        w.life.act(helper, invite.id(), ACCEPT);
        expect(LifecycleException.class, () -> w.life.act(helper, invite.id(), DECLINE));
        check(w.requests.get(owner, id(record)).request().getStatus() == RequestStatus.IN_PROGRESS, "Accept advances the owner request");
        check(w.requests.submit(owner, record.submissionId(), "", technical("Java")).record().lifecycle().invitationCount() == 1,
                "Retry never recreates invitations");
    }

    private static void expiration(Path folder) throws Exception {
        World w = new World(folder, new LifecyclePolicy(Duration.ofSeconds(10), 1, 9));
        String owner = w.owner(), helper = w.helper(2);
        CommittedRequest original = w.submit(owner, technical("Java"));
        String invitation = invite(original, helper).id();
        check(w.life.workload(helper, w.clock.instant()) == 1, "Pending consumes capacity");
        w.clock.advance(Duration.ofSeconds(10));
        check(w.life.inbox(helper)[0].invitation().effectiveStatus(w.clock.instant()) == InvitationStatus.EXPIRED
                && w.life.workload(helper, w.clock.instant()) == 0, "Expires at the deadline");
        check(expect(LifecycleException.class, () -> w.life.act(helper, invitation, ACCEPT)).kind() == LifecycleException.Kind.EXPIRED,
                "Expired invite cannot be accepted");
        check(w.life.rematch(owner, id(original)).added() == 0, "Same helper is excluded from replacement");

        CommittedRequest second = w.submit(owner, technical("Java"));
        String accepted = invite(second, helper).id();
        w.life.act(helper, accepted, ACCEPT);
        w.clock.advance(Duration.ofSeconds(11));
        check(w.life.workload(helper, w.clock.instant()) == 1, "Accepted work remains active after the pending deadline");
        w.life.act(helper, accepted, RequestLifecycleService.Action.WITHDRAW);
        check(w.life.workload(helper, w.clock.instant()) == 0, "Withdrawal releases the slot");

        CommittedRequest third = w.submit(owner, technical("Java"));
        w.life.close(owner, id(third), false);
        expect(LifecycleException.class, () -> w.life.act(helper, invite(third, helper).id(), ACCEPT));
        check(w.life.workload(helper, w.clock.instant()) == 0, "Cancellation releases active work");
        expect(LifecycleException.class, () -> w.life.respond(helper, invite(third, helper).id(), FIRST));
    }

    private static void replacements(Path folder) throws Exception {
        World w = new World(folder, new LifecyclePolicy(Duration.ofHours(24), 1, 4));
        String owner = w.owner();
        for (int i = 2; i < 6; i++) w.helper(i);
        String mismatch = w.owner(6);
        w.accounts.saveConfirmedProfile(mismatch, profile("JavaScript"));
        w.accounts.updateAvailability(mismatch, true);
        CommittedRequest first = w.submit(owner, technical("Java"));
        check(first.lifecycle().invitationCount() == 3, "Initial three");
        Invitation[] invited = first.lifecycle().invitations();
        CommittedRequest other = w.submit(owner, technical("Java"));
        check(other.lifecycle().invitationCount() == 1 && !first.match().includes(other.match().getSelectedIds()[0]), "Overloaded helpers excluded");
        w.life.close(owner, id(other), false);

        w.life.act(invited[0].helperId(), invited[0].id(), ACCEPT);
        w.life.respond(invited[0].helperId(), invited[0].id(), FIRST);
        check(w.life.workload(invited[0].helperId(), w.clock.instant()) == 0, "Response completes workload");
        w.life.act(invited[1].helperId(), invited[1].id(), DECLINE);
        check(w.life.rematch(owner, id(first)).added() == 1, "One newly eligible helper fills the only vacant slot");
        CommittedRequest replaced = w.requests.get(owner, id(first));
        Invitation extra = replaced.lifecycle().invitations()[3];
        check(!first.match().includes(extra.helperId()) && !extra.helperId().equals(mismatch)
                && replaced.lifecycle().responseCount() == 1, "No prior helper reused and previous response retained");
        check(replaced.match().getId().equals(first.match().getId()), "Original match preserved as history");
        RequestForm equalAcademic = new RequestForm(RequestCategory.ACADEMIC, "Java tutoring", PhaseFourTests.DESCRIPTION,
                "Java", "", "", "Programming", true, "", "", "", "", "", "", "", "", "");
        HelpRequest next = HelpRequest.create("fresh", owner, equalAcademic, ClassificationSource.MANUAL, w.clock.instant());
        MatchingEngine noSwap = new MatchingEngine(new Random() {
            @Override public int nextInt(int bound) { return bound - 1; }
        }, MatchingPolicy.HISTORY_WINDOW);
        var selection = noSwap.selectCandidates(next,
                new model.Student[]{w.accounts.findById(invited[0].helperId()), w.accounts.findById(extra.helperId())},
                new CommittedRequest[]{replaced}, w.clock.instant(), 1);
        check(selection.ids()[0].equals(invited[0].helperId()),
                "Initial match with its invitation and replacement invitation each count exactly once");
        w.life.act(extra.helperId(), extra.id(), DECLINE);
        check(w.life.rematch(owner, id(first)).added() == 0 && w.store.load(10).findOwned(owner, id(first)).lifecycle().invitationCount() == 4,
                "Attempt limit and persisted replacements");
    }

    private static void concurrentDecisions(Path folder) throws Exception {
        World w = new World(folder, LifecyclePolicy.DEFAULT);
        String helper = w.helper(2);
        var request = w.submit(w.owner(), technical("Java"));
        String id = invite(request, helper).id();
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger conflicts = new AtomicInteger();
        AtomicReference<Throwable> error = new AtomicReference<>();
        Thread first = decision(w, helper, id, ACCEPT, start, conflicts, error);
        Thread second = decision(w, helper, id, DECLINE, start, conflicts, error);
        first.start();
        second.start();
        start.countDown();
        first.join(5000);
        second.join(5000);
        check(!first.isAlive() && !second.isAlive() && error.get() == null && conflicts.get() == 1, "One conflict is returned");
        Invitation persisted = w.store.load(10).findOwned(request.request().getRequesterId(), id(request)).lifecycle().findInvitation(id);
        check(persisted.status() == InvitationStatus.ACCEPTED || persisted.status() == InvitationStatus.DECLINED, "One committed decision");
    }

    private static Thread decision(World w, String helper, String id, RequestLifecycleService.Action action,
                                   CountDownLatch start, AtomicInteger conflicts, AtomicReference<Throwable> error) {
        return new Thread(() -> {
            try {
                start.await();
                w.life.act(helper, id, action);
            } catch (LifecycleException expected) {
                conflicts.incrementAndGet();
            } catch (Throwable failed) {
                error.set(failed);
            }
        });
    }

    private static void responses(Path folder) throws Exception {
        World w = new World(folder, LifecyclePolicy.DEFAULT);
        String owner = w.owner(), helper = w.helper(2), other = w.owner(3);
        w.accounts.saveConfirmedProfile(helper, profile("Java", "FYP guidance"));
        for (RequestForm form : new RequestForm[]{technical("Java"), academic()}) {
            CommittedRequest request = w.submit(owner, form);
            String invite = invite(request, helper).id();
            expect(LifecycleException.class, () -> w.life.respond(helper, invite, FIRST));
            w.life.act(helper, invite, ACCEPT);
            expect(RecordNotFoundException.class, () -> w.life.respond(other, invite, FIRST));
            expect(InvalidInputException.class, () -> w.life.respond(helper, invite, "      "));
            expect(InvalidInputException.class, () -> w.life.respond(helper, invite, "X".repeat(8001)));
            StudentResponse response = w.life.respond(helper, invite, FIRST);
            check(w.life.respond(helper, invite, FIRST).id().equals(response.id()), "Same response is an idempotent retry");
            expect(LifecycleException.class, () -> w.life.respond(helper, invite, SECOND));
            check(w.requests.get(owner, id(request)).lifecycle().responses()[0].content().equals(FIRST), "Owner sees original");
            expect(RecordNotFoundException.class, () -> w.requests.get(other, id(request)));
            w.life.close(owner, id(request), true);
            check(w.reopen().get(owner, id(request)).lifecycle().responses()[0].content().equals(FIRST), "Original Unicode and newline persist");
        }
    }

    private static void summaries(Path folder) throws Exception {
        World w = new World(folder, LifecyclePolicy.DEFAULT);
        String owner = w.owner();
        for (int i = 2; i <= 4; i++) w.helper(i);
        CommittedRequest request = w.submit(owner, technical("Java"));
        Invitation[] invited = request.lifecycle().invitations();
        RequestSummaryService summaries = w.summaries(fixture("valid"));
        expect(LifecycleException.class, () -> summaries.generate(owner, id(request)));
        expect(RecordNotFoundException.class, () -> summaries.generate(invited[0].helperId(), id(request)));

        String[] responses = {FIRST + " Fictional contact: student@example.com", SECOND, THIRD};
        for (int i = 0; i < 3; i++) {
            deliver(w, invited[i], responses[i]);
            if (i > 0) check(w.requests.get(owner, id(request)).lifecycle().summary().sourceResponseCount() == i, "Old summary preserved as outdated");
            w.clock.advance(Duration.ofSeconds(3));
            RequestSummary saved = summaries.generate(owner, id(request));
            check(saved.sourceResponseCount() == i + 1 && saved.content().overview().contains("captured " + (i + 1)),
                    "Summary uses the exact committed response set");
        }
        w.life.close(owner, id(request), true);
        var restored = w.reopen().get(owner, id(request));
        check(restored.request().getStatus() == RequestStatus.RESOLVED && restored.lifecycle().summary().sourceResponseCount() == 3,
                "Summary and resolution survive restart");
    }

    private static void failedProvider(Path folder) throws Exception {
        World w = new World(folder, LifecyclePolicy.DEFAULT);
        String owner = w.owner(), helper = w.helper(2);
        CommittedRequest request = w.submit(owner, technical("Java"));
        deliver(w, invite(request, helper), FIRST);
        RequestSummary committed = w.summaries(fixture("valid")).generate(owner, id(request));
        for (String kind : new String[]{"malformed", "bad-ref", "oversized", "timeout", "unavailable"}) {
            AiException error = expect(AiException.class, () -> w.summaries(fixture(kind)).generate(owner, id(request)));
            check(error.getKind() != AiException.Kind.RATE_LIMITED, "Specific provider failure");
            check(w.requests.get(owner, id(request)).lifecycle().summary() == committed, "Previous summary unchanged");
            check(w.requests.get(owner, id(request)).lifecycle().responses()[0].content().equals(FIRST), "Original response unchanged");
        }
        expect(AiException.class, () -> w.summaries(null).generate(owner, id(request)));
        w.life.close(owner, id(request), true);
    }

    private static void staleSummary(Path folder) throws Exception {
        World w = new World(folder, LifecyclePolicy.DEFAULT);
        String owner = w.owner();
        w.helper(2);
        w.helper(3);
        CommittedRequest request = w.submit(owner, technical("Java"));
        Invitation[] invited = request.lifecycle().invitations();
        deliver(w, invited[0], FIRST);
        CountDownLatch providerEntered = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        RequestSummaryService summaries = w.summaries(new AiProvider() {
            @Override public String analyze(String input) { throw new UnsupportedOperationException(); }
            @Override public String summarize(String question, String[] responses) {
                providerEntered.countDown();
                try {
                    if (!release.await(5, TimeUnit.SECONDS)) throw new AssertionError("Provider did not resume");
                } catch (InterruptedException failure) {
                    Thread.currentThread().interrupt();
                    throw new AssertionError(failure);
                }
                return output(responses.length, "R1");
            }
        });
        AtomicReference<Throwable> result = new AtomicReference<>();
        Thread worker = new Thread(() -> {
            try {
                summaries.generate(owner, id(request));
            } catch (Throwable rejected) {
                result.set(rejected);
            }
        });
        worker.start();
        try {
            check(providerEntered.await(5, TimeUnit.SECONDS), "Provider is in flight");
            check(expect(AiException.class, () -> summaries.generate(owner, id(request))).getKind() == AiException.Kind.RATE_LIMITED,
                    "Parallel generation rejected");
            deliver(w, invited[1], SECOND);
        } finally {
            release.countDown();
            worker.join(5000);
        }
        check(result.get() instanceof LifecycleException && w.requests.get(owner, id(request)).lifecycle().summary() == null,
                "Stale provider result discarded and lock released during request");
    }

    private static void hackathon(Path folder) throws Exception {
        World w = new World(folder, LifecyclePolicy.DEFAULT);
        String owner = w.owner();
        String outsider = w.owner(8);
        for (int i = 2; i <= 5; i++) {
            String helper = w.helper(i);
            w.accounts.updateCollaboration(helper, new CollaborationPreferences(
                    CollaborationPreferences.Hackathon.parse(DAY, "Developer", "IN_PERSON"), null));
        }
        CommittedRequest request = w.submit(owner, companion(false));
        Invitation[] invited = request.lifecycle().invitations();
        expect(LifecycleException.class, () -> w.life.connect(owner, id(request), invited[0].id()));
        expect(RecordNotFoundException.class, () -> w.life.connect(outsider, id(request), invited[0].id()));
        for (Invitation invite : invited) {
            w.life.act(invite.helperId(), invite.id(), ACCEPT);
            expect(LifecycleException.class, () -> w.life.respond(invite.helperId(), invite.id(), FIRST));
            var result = w.life.connect(owner, id(request), invite.id());
            check(result.role().equals("Developer") && result.sharedSkills()[0].equals("Java"), "Consented role and matched skills");
            check(w.life.connect(owner, id(request), invite.id()).id().equals(result.id()), "Connection confirmation is idempotent");
        }
        check(w.life.connections(owner).length == 3 && w.life.connections(outsider).length == 0
                && w.life.rematch(owner, id(request)).added() == 0, "Participant access and three-person limit");
        w.life.close(owner, id(request), true);
        check(w.reopen().get(owner, id(request)).lifecycle().connectionCount() == 3, "Connections survive restart");
    }

    private static void ride(Path folder) throws Exception {
        World w = new World(folder, LifecyclePolicy.DEFAULT);
        String owner = w.owner(), first = w.helper(2), second = w.helper(3);
        CollaborationPreferences.Ride compatible = CollaborationPreferences.Ride.parse(DAY, "09:10", "09:40", "UM_MAIN_GATE", "UNIVERSITY_LRT");
        for (String id : new String[]{first, second}) w.accounts.updateCollaboration(id, new CollaborationPreferences(null, compatible));
        CommittedRequest request = w.submit(owner, companion(true));
        String invite = invite(request, first).id();
        w.life.act(first, invite, ACCEPT);
        for (CollaborationPreferences.Ride mismatched : new CollaborationPreferences.Ride[]{
                CollaborationPreferences.Ride.parse("2030-05-21", "09:10", "09:40", "UM_MAIN_GATE", "UNIVERSITY_LRT"),
                CollaborationPreferences.Ride.parse(DAY, "09:10", "09:40", "UNIVERSITY_LRT", "UM_MAIN_GATE"),
                CollaborationPreferences.Ride.parse(DAY, "09:30", "10:00", "UM_MAIN_GATE", "UNIVERSITY_LRT")}) {
            w.accounts.updateCollaboration(first, new CollaborationPreferences(null, mismatched));
            expect(LifecycleException.class, () -> w.life.connect(owner, id(request), invite));
        }
        w.accounts.updateCollaboration(first, new CollaborationPreferences(null, compatible));
        var confirmed = w.life.connect(owner, id(request), invite);
        check(confirmed.startTime().equals("09:10") && confirmed.endTime().equals("09:30"), "Agreed public window is the overlap");
        CommittedRequest saved = w.requests.get(owner, id(request));
        check(saved.request().getStatus() == RequestStatus.RESOLVED && invite(saved, second).status() == InvitationStatus.CANCELLED,
                "One ride companion resolves and cancels remaining invitations");
        expect(LifecycleException.class, () -> w.life.act(second, invite(saved, second).id(), ACCEPT));
        check(w.life.connections(second).length == 0 && w.life.connections(first).length == 1, "Only the two participants have access");
    }

    private static void migration(Path folder) throws Exception {
        World w = new World(folder, LifecyclePolicy.DEFAULT);
        String owner = w.owner(), helper = w.helper(2), outsider = w.owner(3);
        CommittedRequest record = w.submit(owner, technical("Java"));
        String line = Files.readAllLines(w.path).get(1);
        Files.writeString(w.path, "retriever-requests-v1\n" + line.substring(0, line.lastIndexOf(",\"lifecycle\":")) + "}\n");
        RequestService migrated = w.reopen();
        var historical = migrated.get(owner, id(record));
        check(!historical.lifecycle().activated() && historical.lifecycle().invitationCount() == 0
                && historical.match().includes(helper), "Historical match preserved without automatically inviting");
        expect(RecordNotFoundException.class, () -> migrated.lifecycle().activate(outsider, id(record)));
        check(migrated.lifecycle().activate(owner, id(record)) == 1 && migrated.lifecycle().activate(owner, id(record)) == 0,
                "Activation is owner-only and idempotent");
        check(Files.readString(w.path).startsWith("retriever-requests-v2\n"), "First save upgrades the snapshot");
    }

    private static void persistenceFailure(Path folder) throws Exception {
        World w = new World(folder, LifecyclePolicy.DEFAULT);
        String owner = w.owner(), helper = w.helper(2);
        CommittedRequest record = w.submit(owner, technical("Java"));
        String invitation = invite(record, helper).id();
        w.life.act(helper, invitation, ACCEPT);
        StudentResponse response = w.life.respond(helper, invitation, FIRST);
        RequestSummary saved = w.summaries(fixture("valid")).generate(owner, id(record));
        String original = Files.readString(w.path);
        Path directory = w.path.getParent();
        Path backup = folder.resolve("backup");
        Files.move(directory, backup);
        Files.writeString(directory, "block");
        try {
            expect(DataPersistenceException.class, () -> w.summaries(fixture("valid")).generate(owner, id(record)));
            expect(DataPersistenceException.class, () -> w.life.close(owner, id(record), true));
            check(w.requests.get(owner, id(record)).lifecycle().summary() == saved
                    && w.requests.get(owner, id(record)).request().getStatus() == RequestStatus.IN_PROGRESS,
                    "Failed writes preserve live state");
            check(Files.readString(backup.resolve(w.path.getFileName())).equals(original), "Disk remains unchanged");
        } finally {
            Files.delete(directory);
            Files.move(backup, directory);
        }
        Files.writeString(w.path, original.replace("\"sourceResponseIds\":[\"" + response.id() + "\"]",
                "\"sourceResponseIds\":[\"unknown-response\"]"));
        expect(DataPersistenceException.class, () -> w.store.load(10));
    }

    static AiProvider fixture(String mode) {
        return new AiProvider() {
            @Override public String analyze(String input) { throw new UnsupportedOperationException(); }
            @Override public String summarize(String question, String[] responses) throws AiException {
                check(question.contains("fictional"), "Question supplied to provider");
                check(!responses[0].contains("student@example.com"), "Avoid personal contact fields");
                return switch (mode) {
                    case "malformed" -> "not json";
                    case "bad-ref" -> output(responses.length, "R9");
                    case "oversized" -> " ".repeat(25_000);
                    case "timeout" -> throw new AiException(AiException.Kind.TIMEOUT, "fixture timeout");
                    case "unavailable" -> throw new AiException(AiException.Kind.UNAVAILABLE, "fixture unavailable");
                    default -> {
                        String[] refs = new String[responses.length];
                        for (int i = 0; i < refs.length; i++) refs[i] = "R" + (i + 1);
                        yield output(responses.length, refs);
                    }
                };
            }
        };
    }

    private static String output(int count, String... refs) {
        return "{\"title\":\"Fixture synthesis\",\"overview\":" + Json.quote("Fixture captured " + count + " response(s).")
                + ",\"keyPoints\":[\"Try both examples.\"],\"actionSteps\":[],\"differences\":[],\"limitations\":[],"
                + "\"sourceResponseIds\":" + util.RequestJson.stringArray(refs) + "}";
    }

    static RequestForm technical(String skills) { return PhaseFourTests.technical(skills, ""); }

    private static RequestForm academic() {
        return new RequestForm(RequestCategory.ACADEMIC, "FYP guidance", PhaseFourTests.DESCRIPTION, "FYP guidance", "",
                "", "FYP preparation", false, "", "", "", "", "", "", "", "", "");
    }

    static RequestForm companion(boolean ride) {
        return new RequestForm(RequestCategory.COMPANION, ride ? "Public route" : "Hackathon team", PhaseFourTests.DESCRIPTION,
                ride ? "" : "Java", "", "", "", false, ride ? "RIDE_SHARING" : "HACKATHON_TEAM", ride ? "" : "Campus Hack",
                ride ? "" : "Developer", ride ? "" : "ANY", DAY, ride ? "09:00" : "", ride ? "09:30" : "",
                ride ? "UM_MAIN_GATE" : "", ride ? "UNIVERSITY_LRT" : "");
    }

    static String id(CommittedRequest record) { return record.request().getRequestId(); }

    static Invitation invite(CommittedRequest request, String helper) { return request.lifecycle().findHelper(helper); }

    private static void deliver(World world, Invitation invite, String content) throws Exception {
        world.life.act(invite.helperId(), invite.id(), ACCEPT);
        world.life.respond(invite.helperId(), invite.id(), content);
    }

    static CapabilityProfile profile(String... tags) throws Exception {
        return new CapabilityProfile(90, 95, 80, tags, true, ProfileSource.MANUAL,
                new CapabilityProfile.Notes("Technical", "Academic", "Companion", "Fixture summary"), PhaseFourTests.NOW);
    }

    static void check(boolean condition, String message) { PhaseFourTests.check(condition, message); }

    private static void run(String name, FileAction test) throws Exception {
        Path folder = Files.createTempDirectory("retriever-phase-five-");
        try {
            test.run(folder);
            System.out.println("PASS " + name);
        } finally {
            try (var paths = Files.walk(folder)) {
                for (Path path : paths.sorted(Comparator.reverseOrder()).toArray(Path[]::new)) Files.delete(path);
            }
        }
    }

    private static <T extends Exception> T expect(Class<T> type, TestAction action) throws Exception {
        try {
            action.run();
        } catch (Exception error) {
            if (type.isInstance(error)) return type.cast(error);
            throw new AssertionError("Expected " + type.getSimpleName(), error);
        }
        throw new AssertionError("Expected " + type.getSimpleName());
    }

    static final class World {
        final AccountService accounts;
        final RequestService requests;
        final RequestLifecycleService life;
        final RequestFileStore store;
        final Path path;
        final MutableClock clock = new MutableClock();
        private final LifecyclePolicy policy;

        World(Path root, LifecyclePolicy policy) throws Exception {
            this.policy = policy;
            accounts = PhaseFourTests.accounts(root.resolve("students.txt"));
            path = root.resolve("data/requests.txt");
            store = new RequestFileStore(path);
            requests = reopen();
            life = requests.lifecycle();
        }

        String owner() throws Exception { return owner(1); }
        String owner(int number) throws Exception {
            return PhaseFourTests.register(accounts, "LOCAL-" + (10 + number));
        }
        String helper(int number) throws Exception {
            String id = owner(number);
            accounts.saveConfirmedProfile(id, profile("Java"));
            accounts.updateAvailability(id, true);
            return id;
        }

        RequestService reopen() throws Exception {
            return new RequestService(accounts, store, new RequestClassifier(null, clock, 10),
                    new MatchingEngine(new Random(2), MatchingPolicy.HISTORY_WINDOW), clock, 10, policy);
        }

        CommittedRequest submit(String owner, RequestForm form) throws Exception {
            return requests.submit(owner, PhaseFourTests.key(), "", form).record();
        }

        RequestSummaryService summaries(AiProvider provider) { return new RequestSummaryService(requests, provider, clock); }
    }

    static final class MutableClock extends Clock {
        private volatile Instant now = PhaseFourTests.NOW;
        void advance(Duration duration) { now = now.plus(duration); }
        @Override public Instant instant() { return now; }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return Clock.fixed(now, zone); }
    }

    @FunctionalInterface private interface FileAction { void run(Path folder) throws Exception; }
    @FunctionalInterface private interface TestAction { void run() throws Exception; }
}
