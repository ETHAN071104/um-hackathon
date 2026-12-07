package service;

import exception.AiException;
import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.LifecycleException;
import exception.RecordNotFoundException;
import model.CommittedRequest;
import model.RequestCategory;
import model.RequestSummary;
import model.StudentResponse;
import service.ai.AiProvider;
import util.Json;
import util.LifecycleJson;
import util.PeerText;
import util.RequestJson;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

public final class RequestSummaryService {
    private static final int MAX_OUTPUT_BYTES = 24_576;
    private static final Duration COOLDOWN = Duration.ofSeconds(3);
    private final RequestService requests;
    private final AiProvider provider;
    private final Clock clock;
    private boolean generating;
    private Instant nextGeneration = Instant.MIN;

    public RequestSummaryService(RequestService requests, AiProvider provider, Clock clock) {
        this.requests = requests;
        this.provider = provider;
        this.clock = clock;
    }

    public RequestSummary generate(String owner, String requestId) throws RecordNotFoundException, LifecycleException,
            AiException, InvalidInputException, DataPersistenceException, DuplicateRecordException {
        StudentResponse[] captured;
        String question;
        synchronized (requests) {
            CommittedRequest record = requests.get(owner, requestId);
            requireKnowledge(record);
            RequestLifecycleService.requireOpen(record.request());
            captured = record.lifecycle().responses();
            if (captured.length == 0) throw LifecycleException.conflict("A summary requires at least one submitted response.");
            if (provider == null) throw aiUnavailable();
            if (generating || clock.instant().isBefore(nextGeneration)) {
                throw new AiException(AiException.Kind.RATE_LIMITED, "A summary is running or was just requested. Try again shortly.");
            }
            generating = true;
            nextGeneration = clock.instant().plus(COOLDOWN);
            question = PeerText.redact(record.request().getDescription());
        }

        try {
            String[] sources = new String[captured.length];
            String[] responses = new String[captured.length];
            for (int i = 0; i < captured.length; i++) {
                sources[i] = captured[i].id();
                responses[i] = PeerText.redact(captured[i].content());
            }
            RequestSummary.Content content = parse(call(question, responses), sources.length);
            synchronized (requests) {
                CommittedRequest latest = requests.get(owner, requestId);
                RequestLifecycleService.requireOpen(latest.request());
                if (latest.lifecycle().responseCount() != sources.length) {
                    throw LifecycleException.conflict("New responses arrived while the summary was running. Generate it again.");
                }
                RequestSummary summary = new RequestSummary(UUID.randomUUID().toString(), requestId, clock.instant(), sources, content);
                requests.replace(latest, latest.request(), latest.lifecycle().withSummary(summary));
                return summary;
            }
        } finally {
            synchronized (requests) {
                generating = false;
            }
        }
    }

    private String call(String question, String[] responses) throws AiException {
        try {
            return provider.summarize(question, responses);
        } catch (AiException failed) {
            throw switch (failed.getKind()) {
                case UNAVAILABLE -> aiUnavailable();
                case TIMEOUT -> new AiException(AiException.Kind.TIMEOUT, "Summary generation timed out. Your responses are still available.");
                case INVALID_RESPONSE -> invalid();
                case RATE_LIMITED -> new AiException(AiException.Kind.RATE_LIMITED, "The provider is rate limiting summaries. Try again shortly.");
            };
        }
    }

    private static RequestSummary.Content parse(String raw, int expected) throws AiException {
        try {
            if (raw == null || raw.length() > MAX_OUTPUT_BYTES || raw.getBytes(StandardCharsets.UTF_8).length > MAX_OUTPUT_BYTES) {
                throw new InvalidInputException("Invalid result size.");
            }
            Json.Fields fields = Json.parseDocument(raw);
            fields.allow("title", "overview", "keyPoints", "actionSteps", "differences", "limitations", "sourceResponseIds");
            String[] refs = RequestJson.strings(fields.array("sourceResponseIds"));
            boolean[] seen = new boolean[expected];
            if (refs.length != expected) throw new InvalidInputException("Incorrect summary source count.");
            for (String label : refs) {
                int index = label.length() == 2 && label.charAt(0) == 'R' ? label.charAt(1) - '1' : -1;
                if (index < 0 || index >= expected || seen[index]) throw new InvalidInputException("Invalid summary reference.");
                seen[index] = true;
            }
            return LifecycleJson.readContent(fields);
        } catch (InvalidInputException exception) {
            throw invalid();
        }
    }

    private static void requireKnowledge(CommittedRequest record) throws LifecycleException {
        if (record.request().getCategory() == RequestCategory.COMPANION) {
            throw LifecycleException.conflict("Companion requests use collaboration instead of student responses.");
        }
    }

    private static AiException aiUnavailable() {
        return new AiException(AiException.Kind.UNAVAILABLE, "Summary generation is unavailable. You can still read the original responses.");
    }

    private static AiException invalid() {
        return new AiException(AiException.Kind.INVALID_RESPONSE, "The provider returned an invalid summary. Your responses are still available.");
    }
}
