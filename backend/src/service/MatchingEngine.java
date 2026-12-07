package service;

import exception.InvalidInputException;
import model.CapabilityProfile;
import model.CommittedRequest;
import model.HelpRequest;
import model.Invitation;
import model.MatchResult;
import model.MatchingPolicy;
import model.Student;

import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.UUID;
import java.util.random.RandomGenerator;

public final class MatchingEngine {
    private final RandomGenerator random;
    private final Duration historyWindow;

    public MatchingEngine(RandomGenerator random, Duration historyWindow) {
        this.random = random;
        this.historyWindow = historyWindow;
    }

    public MatchResult match(HelpRequest request, Student[] students, CommittedRequest[] history, Instant now)
            throws InvalidInputException {
        Selection selection = selectCandidates(request, students, history, now, MatchingPolicy.MAX_MATCHES);
        return new MatchResult(UUID.randomUUID().toString(), request.getRequestId(), now, MatchingPolicy.VERSION,
                selection.considered(), selection.primaryEligible(), selection.fallbackEligible(), selection.ids(), selection.tiers());
    }

    public Selection selectCandidates(HelpRequest request, Student[] students, CommittedRequest[] history, Instant now, int limit) {
        Student[] primary = new Student[students.length];
        Student[] fallback = new Student[students.length];
        int primaryCount = 0;
        int fallbackCount = 0;
        int considered = 0;
        CommittedRequest earlier = null;
        for (CommittedRequest prior : history) {
            if (prior.request().getRequestId().equals(request.getRequestId())) {
                earlier = prior;
                break;
            }
        }

        for (Student candidate : students) {
            if (candidate == null) continue;
            considered++;
            if (earlier != null && (earlier.match().includes(candidate.getStudentId())
                    || earlier.lifecycle().findHelper(candidate.getStudentId()) != null)) continue;
            if (eligible(request, candidate, MatchResult.Tier.PRIMARY)) {
                primary[primaryCount++] = candidate;
            } else if (eligible(request, candidate, MatchResult.Tier.FALLBACK)) {
                fallback[fallbackCount++] = candidate;
            }
        }

        String[] ids = new String[limit];
        MatchResult.Tier[] tiers = new MatchResult.Tier[limit];
        Instant since = now.minus(historyWindow);
        int picked = select(primary, primaryCount, MatchResult.Tier.PRIMARY, since, now, history, ids, tiers, 0);
        picked = select(fallback, fallbackCount, MatchResult.Tier.FALLBACK, since, now, history, ids, tiers, picked);
        return new Selection(considered, primaryCount, fallbackCount, Arrays.copyOf(ids, picked), Arrays.copyOf(tiers, picked));
    }

    public boolean eligible(HelpRequest request, Student student, MatchResult.Tier tier) {
        CapabilityProfile profile = student.getCapabilityProfile();
        return !student.getStudentId().equals(request.getRequesterId()) && student.isAvailable()
                && student.getCredential() != null && profile.isConfirmed()
                && request.meetsCategoryCriteria(student, tier == MatchResult.Tier.FALLBACK);
    }

    private int select(Student[] candidates, int count, MatchResult.Tier tier, Instant since, Instant now,
                       CommittedRequest[] history, String[] selected, MatchResult.Tier[] tiers, int picked) {
        if (picked == selected.length || count == 0) return picked;
        int[] recent = new int[count];
        for (int i = 0; i < count; i++) {
            recent[i] = recentSelections(candidates[i].getStudentId(), history, since, now);
        }

        Student[] tied = new Student[count];
        int last = -1;
        while (picked < selected.length) {
            int next = Integer.MAX_VALUE;
            for (int load : recent) {
                if (load > last && load < next) next = load;
            }
            if (next == Integer.MAX_VALUE) break;
            int tiedCount = 0;
            for (int i = 0; i < count; i++) {
                if (recent[i] == next) tied[tiedCount++] = candidates[i];
            }
            fisherYates(tied, tiedCount, random);
            for (int i = 0; i < tiedCount && picked < selected.length; i++) {
                selected[picked] = tied[i].getStudentId();
                tiers[picked++] = tier;
            }
            last = next;
        }
        return picked;
    }

    private static int recentSelections(String id, CommittedRequest[] history, Instant since, Instant now) {
        int count = 0;
        for (CommittedRequest record : history) {
            MatchResult match = record.match();
            if (match.includes(id)) {
                if (inWindow(match.getMatchedAt(), since, now)) count++;
            } else {
                Invitation extra = record.lifecycle().findHelper(id);
                if (extra != null && inWindow(extra.createdAt(), since, now)) count++;
            }
        }
        return count;
    }

    private static boolean inWindow(Instant time, Instant since, Instant now) {
        return !time.isBefore(since) && !time.isAfter(now);
    }

    public record Selection(int considered, int primaryEligible, int fallbackEligible, String[] ids, MatchResult.Tier[] tiers) {}

    public static void fisherYates(Student[] candidates, int count, RandomGenerator random) {
        for (int i = count - 1; i > 0; i--) {
            int j = random.nextInt(i + 1);
            Student temporary = candidates[i];
            candidates[i] = candidates[j];
            candidates[j] = temporary;
        }
    }
}
