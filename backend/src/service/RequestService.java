package service;

import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import model.ClassificationSource;
import model.CommittedRequest;
import model.HelpRequest;
import model.MatchResult;
import model.RequestForm;
import model.RequestLifecycle;
import repository.RequestFileStore;
import repository.RequestRepository;

import java.time.Clock;
import java.time.Instant;
import java.util.Arrays;
import java.util.UUID;

public final class RequestService {
    private final AccountService accounts;
    private final RequestFileStore store;
    private final RequestClassifier classifier;
    private final MatchingEngine matching;
    private final Clock clock;
    private final int capacity;
    private final RequestLifecycleService lifecycle;
    private RequestRepository requests;

    public RequestService(AccountService accounts, RequestFileStore store, RequestClassifier classifier,
                          MatchingEngine matching, Clock clock, int capacity)
            throws DataPersistenceException, InvalidInputException {
        this(accounts, store, classifier, matching, clock, capacity, LifecyclePolicy.DEFAULT);
    }

    public RequestService(AccountService accounts, RequestFileStore store, RequestClassifier classifier,
                          MatchingEngine matching, Clock clock, int capacity, LifecyclePolicy policy)
            throws DataPersistenceException, InvalidInputException {
        this.accounts = accounts;
        this.store = store;
        this.classifier = classifier;
        this.matching = matching;
        this.clock = clock;
        this.capacity = capacity;
        requests = store.load(capacity);
        lifecycle = new RequestLifecycleService(this, accounts, matching, clock, policy);
    }

    public synchronized Commit submit(String owner, String submission, String draftId, RequestForm form)
            throws InvalidInputException, DuplicateRecordException, RecordNotFoundException, RepositoryFullException,
            DataPersistenceException {
        String key = RequestFileStore.submissionId(submission);
        RequestForm checked = form.validate(true);
        CommittedRequest prior = requests.findSubmission(owner, key);
        if (prior != null) {
            if (!prior.request().getForm().equals(checked)) {
                throw new DuplicateRecordException("That submission ID is already used by a different request.");
            }
            return new Commit(prior, false);
        }
        if (requests.getCount() == capacity) throw new RepositoryFullException("The request repository is full.");

        ClassificationSource source = classifier.source(owner, draftId, checked.category());
        Instant now = clock.instant();
        HelpRequest request = HelpRequest.create(UUID.randomUUID().toString(), owner, checked, source, now);
        synchronized (accounts) {
            MatchResult result = matching.match(request, lifecycle.availableCandidates(now), requests.getCommitted(), now);
            if (result.getSelectedCount() > 0) request.markMatched();
            RequestLifecycle state = RequestLifecycle.UNACTIVATED.append(lifecycle.createInvitations(request,
                    result.getSelectedIds(), result.getSelectedTiers(), now));
            CommittedRequest record = new CommittedRequest(request, result, key, state);
            RequestRepository proposed = requests.copy();
            proposed.add(record);
            store.save(proposed);
            requests = proposed;
            classifier.consume(owner, draftId);
            return new Commit(record, true);
        }
    }

    public synchronized CommittedRequest get(String owner, String id) throws RecordNotFoundException {
        return requests.findOwned(owner, id);
    }

    public synchronized CommittedRequest[] list(String owner) {
        CommittedRequest[] all = requests.getCommitted();
        CommittedRequest[] owned = new CommittedRequest[all.length];
        int count = 0;
        for (int i = all.length - 1; i >= 0; i--) {
            if (all[i].request().getRequesterId().equals(owner)) owned[count++] = all[i];
        }
        return Arrays.copyOf(owned, count);
    }

    public RequestLifecycleService lifecycle() { return lifecycle; }

    synchronized CommittedRequest[] snapshot() { return requests.getCommitted(); }

    synchronized CommittedRequest replace(CommittedRequest current, HelpRequest request, RequestLifecycle state)
            throws InvalidInputException, DataPersistenceException, DuplicateRecordException, RecordNotFoundException {
        RequestRepository proposed = requests.copy();
        CommittedRequest updated = new CommittedRequest(request, current.match(), current.submissionId(), state);
        proposed.replace(updated);
        store.save(proposed);
        requests = proposed;
        return updated;
    }

    public record Commit(CommittedRequest record, boolean created) {}
}
