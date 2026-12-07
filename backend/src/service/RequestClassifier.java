package service;

import exception.AiException;
import exception.InvalidInputException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import model.ClassificationSource;
import model.RequestCategory;
import model.RequestForm;
import service.ai.AiProvider;
import util.Json;
import util.RequestJson;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

public final class RequestClassifier {
    private static final Duration DRAFT_LIFETIME = Duration.ofMinutes(15);
    private static final Duration COOLDOWN = Duration.ofSeconds(8);
    private static final int MAX_OUTPUT_BYTES = 16_384;

    private final AiProvider provider;
    private final Clock clock;
    private final Slot[] slots;
    private int count;
    private boolean analyzing;

    public RequestClassifier(AiProvider provider, Clock clock, int maxAccounts) {
        this.provider = provider;
        this.clock = clock;
        this.slots = new Slot[maxAccounts];
    }

    public Draft classify(String owner, String description) throws AiException, InvalidInputException, RepositoryFullException {
        String text = RequestForm.checkDescription(description);
        if (provider == null) throw unavailable();
        Slot slot;
        synchronized (this) {
            slot = find(owner);
            if (slot == null) {
                if (count == slots.length) throw new RepositoryFullException("Request classification capacity reached.");
                slot = new Slot(owner);
                slots[count++] = slot;
            }
            Instant now = clock.instant();
            if (now.isBefore(slot.nextAnalysis)) {
                throw new AiException(AiException.Kind.RATE_LIMITED, "Wait a few seconds before analyzing another request.");
            }
            if (analyzing) throw unavailable();
            analyzing = true;
            slot.nextAnalysis = now.plus(COOLDOWN);
        }
        try {
            String output = provider.classifyRequest(text);
            if (output == null || output.length() > MAX_OUTPUT_BYTES
                    || output.getBytes(StandardCharsets.UTF_8).length > MAX_OUTPUT_BYTES) {
                throw new InvalidInputException("Invalid classification size.");
            }
            RequestForm proposal = RequestJson.readClassification(Json.parseDocument(output), text);
            Draft draft = new Draft(UUID.randomUUID().toString(), proposal, clock.instant().plus(DRAFT_LIFETIME));
            synchronized (this) {
                slot.draftId = draft.id();
                slot.category = proposal.category();
                slot.expiresAt = draft.expiresAt();
            }
            return draft;
        } catch (InvalidInputException failure) {
            throw invalidOutput();
        } catch (AiException failure) {
            throw switch (failure.getKind()) {
                case INVALID_RESPONSE -> invalidOutput();
                case UNAVAILABLE -> unavailable();
                case TIMEOUT -> new AiException(AiException.Kind.TIMEOUT, "Request analysis timed out. Retry or enter the details manually.");
                case RATE_LIMITED -> new AiException(AiException.Kind.RATE_LIMITED, "Request analysis is rate limited. Retry or enter the details manually.");
            };
        } finally {
            synchronized (this) {
                analyzing = false;
            }
        }
    }

    public synchronized ClassificationSource source(String owner, String draftId, RequestCategory category)
            throws RecordNotFoundException {
        if (draftId.isEmpty()) return ClassificationSource.MANUAL;
        Slot slot = find(owner);
        if (slot == null || !draftId.equals(slot.draftId) || !clock.instant().isBefore(slot.expiresAt)) {
            throw new RecordNotFoundException("Request interpretation expired or was replaced. Analyze again or submit manually.");
        }
        return slot.category == category ? ClassificationSource.AI_ASSISTED : ClassificationSource.MANUAL;
    }

    public synchronized void consume(String owner, String draftId) {
        if (draftId.isEmpty()) return;
        Slot slot = find(owner);
        if (slot != null && draftId.equals(slot.draftId)) slot.draftId = null;
    }

    private Slot find(String owner) {
        for (int i = 0; i < count; i++) if (slots[i].owner.equals(owner)) return slots[i];
        return null;
    }

    private static AiException unavailable() {
        return new AiException(AiException.Kind.UNAVAILABLE, "AI request analysis is unavailable. Enter the request details manually.");
    }

    private static AiException invalidOutput() {
        return new AiException(AiException.Kind.INVALID_RESPONSE, "AI returned an invalid interpretation. Retry or enter the details manually.");
    }

    public record Draft(String id, RequestForm details, Instant expiresAt) {}

    private static final class Slot {
        private final String owner;
        private Instant nextAnalysis = Instant.MIN;
        private String draftId;
        private RequestCategory category;
        private Instant expiresAt;
        private Slot(String owner) { this.owner = owner; }
    }
}
