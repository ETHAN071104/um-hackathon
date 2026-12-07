package service;

import exception.AiException;
import exception.DataPersistenceException;
import exception.InvalidInputException;
import exception.ProfileProposalException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import model.CapabilityProfile;
import model.ProfileProposal;
import model.Student;
import service.ai.AiProfileOutput;
import service.ai.AiProvider;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

public final class OnboardingService {
    public static final int MIN_MEANINGFUL_CHARACTERS = 50;
    public static final int MAX_CHARACTERS = 12_000;
    public static final Duration DEFAULT_COOLDOWN = Duration.ofSeconds(8);
    public static final Duration DEFAULT_LIFETIME = Duration.ofMinutes(15);
    private static final int PARALLEL_ANALYSES = 2;

    private final AccountService accounts;
    private final AiProvider provider;
    private final Clock clock;
    private final Duration cooldown;
    private final Duration lifetime;
    private final StudentDraft[] drafts;
    private int draftCount;
    private int activeAnalyses;

    public OnboardingService(AccountService accounts, AiProvider provider, int capacity, Clock clock,
                             Duration cooldown, Duration lifetime) {
        this.accounts = accounts;
        this.provider = provider;
        this.clock = clock;
        this.cooldown = cooldown;
        this.lifetime = lifetime;
        this.drafts = new StudentDraft[capacity];
    }

    public boolean isAiConfigured() { return provider != null; }

    public ProfileProposal analyze(String studentId, String description) throws InvalidInputException, AiException,
            RepositoryFullException, ProfileProposalException {
        String text = validateDescription(description);
        if (!isAiConfigured()) {
            throw new AiException(AiException.Kind.UNAVAILABLE, "AI analysis is unavailable. You can use manual onboarding.");
        }

        StudentDraft draft;
        long generation;
        synchronized (this) {
            draft = draftFor(studentId);
            Instant now = clock.instant();
            if (draft.analyzing || now.isBefore(draft.nextAnalysisAt)) {
                throw new AiException(AiException.Kind.RATE_LIMITED, "Wait a few seconds before requesting another AI analysis.");
            }
            if (activeAnalyses >= PARALLEL_ANALYSES) {
                throw new AiException(AiException.Kind.UNAVAILABLE, "AI analysis is busy. Try again in a moment.");
            }
            draft.analyzing = true;
            draft.nextAnalysisAt = now.plus(cooldown);
            activeAnalyses++;
            generation = ++draft.generation;
        }

        try {
            CapabilityProfile profile = AiProfileOutput.parse(provider.analyze(text));
            synchronized (this) {
                if (draft.generation != generation) {
                    throw new ProfileProposalException(ProfileProposalException.Kind.SUPERSEDED,
                            "This analysis was superseded. Review the current proposal or start again.");
                }
                return publish(draft, profile);
            }
        } finally {
            synchronized (this) {
                draft.analyzing = false;
                activeAnalyses--;
            }
        }
    }

    public synchronized ProfileProposal manual(String studentId, int technical, int academic, int companion, String skills)
            throws InvalidInputException, RepositoryFullException {
        CapabilityProfile profile = ManualProfile.create(technical, academic, companion, skills);
        StudentDraft draft = draftFor(studentId);
        draft.generation++;
        return publish(draft, profile);
    }

    public synchronized Student confirm(String studentId, String proposalId) throws ProfileProposalException,
            DataPersistenceException, InvalidInputException, RecordNotFoundException {
        StudentDraft draft = requireDraft(studentId, proposalId);
        Student committed = accounts.saveConfirmedProfile(studentId, draft.proposal.profile().confirm(clock.instant()));
        clear(draft);
        return committed;
    }

    public synchronized void discard(String studentId, String proposalId) throws ProfileProposalException {
        clear(requireDraft(studentId, proposalId));
    }

    private ProfileProposal publish(StudentDraft draft, CapabilityProfile profile) {
        Instant now = clock.instant();
        draft.proposal = new ProfileProposal(UUID.randomUUID().toString(), draft.ownerId, profile, now, now.plus(lifetime));
        return draft.proposal;
    }

    private StudentDraft requireDraft(String studentId, String proposalId) throws ProfileProposalException {
        StudentDraft draft = findDraft(studentId);
        if (draft == null || draft.proposal == null || !draft.proposal.id().equals(proposalId)) {
            throw new ProfileProposalException(ProfileProposalException.Kind.NOT_FOUND,
                    "This proposal is no longer available. Generate a new one.");
        }
        if (!draft.proposal.expiresAt().isAfter(clock.instant())) {
            clear(draft);
            throw new ProfileProposalException(ProfileProposalException.Kind.EXPIRED,
                    "This proposal expired. Generate a new one.");
        }
        return draft;
    }

    private void clear(StudentDraft draft) {
        draft.proposal = null;
        draft.generation++;
    }

    private StudentDraft draftFor(String studentId) throws RepositoryFullException {
        StudentDraft existing = findDraft(studentId);
        if (existing != null) return existing;
        if (draftCount == drafts.length) throw new RepositoryFullException("The proposal repository is full.");
        StudentDraft draft = new StudentDraft(studentId);
        drafts[draftCount++] = draft;
        return draft;
    }

    private StudentDraft findDraft(String studentId) {
        for (int i = 0; i < draftCount; i++) {
            if (drafts[i].ownerId.equals(studentId)) return drafts[i];
        }
        return null;
    }

    private static String validateDescription(String description) throws InvalidInputException {
        if (description == null || description.codePointCount(0, description.length()) > MAX_CHARACTERS) {
            throw new InvalidInputException("Use a description of at most 12,000 characters.");
        }
        long meaningful = description.codePoints().filter(Character::isLetterOrDigit).limit(MIN_MEANINGFUL_CHARACTERS).count();
        if (meaningful < MIN_MEANINGFUL_CHARACTERS) {
            throw new InvalidInputException("Include at least 50 letters or digits about your experience.");
        }
        return description.strip();
    }

    private static final class StudentDraft {
        private final String ownerId;
        private Instant nextAnalysisAt = Instant.MIN;
        private ProfileProposal proposal;
        private boolean analyzing;
        private long generation;

        private StudentDraft(String ownerId) { this.ownerId = ownerId; }
    }
}
