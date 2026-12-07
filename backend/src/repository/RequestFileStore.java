package repository;

import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.RepositoryFullException;
import model.ClassificationSource;
import model.CommittedRequest;
import model.HelpRequest;
import model.MatchResult;
import model.RequestLifecycle;
import model.RequestStatus;
import util.Json;
import util.LifecycleJson;
import util.RequestJson;

import java.io.BufferedReader;
import java.io.IOException;
import java.nio.channels.FileChannel;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.UUID;

public final class RequestFileStore {
    private static final String LEGACY_HEADER = "retriever-requests-v1";
    private static final String HEADER = "retriever-requests-v2";
    private final SnapshotFile file;

    public RequestFileStore(Path path) { file = new SnapshotFile(path); }

    public FileChannel acquireOwnership() throws DataPersistenceException { return file.acquireOwnership(); }

    public RequestRepository load(int capacity) throws DataPersistenceException, InvalidInputException {
        RequestRepository repository = new RequestRepository(capacity);
        try (BufferedReader reader = file.read()) {
            String header = reader.readLine();
            if (header == null) return repository;
            boolean legacy = LEGACY_HEADER.equals(header);
            if (!legacy && !HEADER.equals(header)) throw new DataPersistenceException("Invalid request snapshot header.", null);
            String line;
            int number = 1;
            while ((line = reader.readLine()) != null) {
                number++;
                try {
                    if (line.length() > 262_144) throw new InvalidInputException("Request record is too large.");
                    repository.add(decode(line, legacy));
                } catch (InvalidInputException | DuplicateRecordException | RepositoryFullException
                         | IllegalArgumentException | DateTimeParseException failure) {
                    throw new DataPersistenceException("Invalid request record at line " + number + ".", failure);
                }
            }
            return repository;
        } catch (NoSuchFileException missing) {
            return repository;
        } catch (IOException failure) {
            throw new DataPersistenceException("Could not read the request snapshot.", failure);
        }
    }

    public void save(RequestRepository repository) throws DataPersistenceException {
        CommittedRequest[] snapshot = repository.getCommitted();
        file.replace(writer -> {
            writer.write(HEADER);
            writer.newLine();
            for (CommittedRequest record : snapshot) {
                writer.write(encode(record));
                writer.newLine();
            }
        });
    }

    public static String submissionId(String value) throws InvalidInputException {
        if (value == null || value.length() != 36) throw new InvalidInputException("A canonical submission UUID is required.");
        try {
            String canonical = UUID.fromString(value).toString();
            if (canonical.equals(value)) return canonical;
        } catch (IllegalArgumentException invalid) {
            // Report the same validation error for malformed and noncanonical IDs.
        }
        throw new InvalidInputException("A canonical submission UUID is required.");
    }

    private static String encode(CommittedRequest record) {
        HelpRequest request = record.request();
        MatchResult match = record.match();
        MatchResult.Tier[] tiers = match.getSelectedTiers();
        String[] tierNames = new String[tiers.length];
        for (int i = 0; i < tiers.length; i++) tierNames[i] = tiers[i].name();
        return "{\"requestId\":" + Json.quote(request.getRequestId()) + ",\"owner\":" + Json.quote(request.getRequesterId())
                + ",\"source\":" + Json.quote(request.getSource().name()) + ",\"created\":" + Json.quote(request.getCreatedAt().toString())
                + ",\"submissionId\":" + Json.quote(record.submissionId()) + ",\"status\":" + Json.quote(request.getStatus().name())
                + ",\"details\":" + RequestJson.form(request.getForm()) + ",\"match\":{\"id\":" + Json.quote(match.getId())
                + ",\"time\":" + Json.quote(match.getMatchedAt().toString()) + ",\"policy\":" + Json.quote(match.getPolicyVersion())
                + ",\"considered\":" + match.getConsidered() + ",\"primary\":" + match.getPrimaryEligible()
                + ",\"fallback\":" + match.getFallbackEligible() + ",\"candidates\":" + RequestJson.stringArray(match.getSelectedIds())
                + ",\"tiers\":" + RequestJson.stringArray(tierNames) + "},\"lifecycle\":" + LifecycleJson.encode(record.lifecycle()) + "}";
    }

    private static CommittedRequest decode(String line, boolean legacy) throws InvalidInputException {
        Json.Fields fields = Json.parseDocument(line);
        fields.allow("requestId", "owner", "source", "created", "submissionId", "status", "details", "match", "lifecycle");
        String id = fields.text("requestId");
        HelpRequest request = HelpRequest.restore(id, fields.text("owner"), RequestJson.readForm(fields.object("details")),
                ClassificationSource.valueOf(fields.text("source")), Instant.parse(fields.text("created")),
                RequestStatus.valueOf(fields.text("status")));
        Json.Fields stored = fields.object("match");
        stored.allow("id", "time", "policy", "considered", "primary", "fallback", "candidates", "tiers");
        String[] tierNames = RequestJson.strings(stored.array("tiers"));
        MatchResult.Tier[] tiers = new MatchResult.Tier[tierNames.length];
        for (int i = 0; i < tiers.length; i++) tiers[i] = MatchResult.Tier.valueOf(tierNames[i]);
        MatchResult match = new MatchResult(stored.text("id"), id, Instant.parse(stored.text("time")), stored.text("policy"),
                stored.integer("considered"), stored.integer("primary"), stored.integer("fallback"),
                RequestJson.strings(stored.array("candidates")), tiers);
        RequestLifecycle lifecycle = legacy ? RequestLifecycle.UNACTIVATED : LifecycleJson.decode(fields.object("lifecycle"));
        return new CommittedRequest(request, match, submissionId(fields.text("submissionId")), lifecycle);
    }
}
