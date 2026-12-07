package repository;

import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import model.CommittedRequest;
import model.CollaborationConnection;
import model.HelpRequest;
import model.Invitation;
import model.MatchResult;
import model.RequestStatus;
import model.StudentResponse;

import java.util.Arrays;

public final class RequestRepository {
    private final HelpRequest[] requests;
    private final CommittedRequest[] committed;
    private int count;

    public RequestRepository(int capacity) throws InvalidInputException {
        if (capacity < 1) throw new InvalidInputException("Request repository capacity must be positive.");
        requests = new HelpRequest[capacity];
        committed = new CommittedRequest[capacity];
    }

    private RequestRepository(HelpRequest[] requests, CommittedRequest[] committed, int count) {
        this.requests = requests;
        this.committed = committed;
        this.count = count;
    }

    public synchronized RequestRepository copy() {
        return new RequestRepository(requests.clone(), committed.clone(), count);
    }

    public synchronized void add(HelpRequest request)
            throws InvalidInputException, DuplicateRecordException, RepositoryFullException {
        checkInsert(request);
        requests[count++] = request;
    }

    public synchronized void add(CommittedRequest record)
            throws InvalidInputException, DuplicateRecordException, RepositoryFullException {
        HelpRequest request = record.request();
        checkInsert(request);
        MatchResult match = record.match();
        RequestStatus expected = match.getSelectedCount() == 0 ? RequestStatus.OPEN : RequestStatus.MATCHED;
        if (!match.getRequestId().equals(request.getRequestId()) || match.includes(request.getRequesterId())
                || match.getMatchedAt().isBefore(request.getCreatedAt())
                || (!record.lifecycle().activated() && request.getStatus() != expected)
                || (request.getStatus() == RequestStatus.MATCHED && match.getSelectedCount() == 0
                    && record.lifecycle().invitationCount() == 0)
                || record.submissionId() == null || record.submissionId().isBlank()) {
            throw new InvalidInputException("Request and matching result are inconsistent.");
        }
        if (findSubmission(request.getRequesterId(), record.submissionId()) != null) {
            throw new DuplicateRecordException("Submission has already been committed.");
        }
        for (int i = 0; i < count; i++) {
            if (committed[i] != null && committed[i].match().getId().equals(match.getId())) {
                throw new DuplicateRecordException("A matching result with that ID already exists.");
            }
        }
        validateLifecycle(record, -1);
        requests[count] = request;
        committed[count++] = record;
    }

    public synchronized void replace(CommittedRequest next) throws RecordNotFoundException, InvalidInputException,
            DuplicateRecordException {
        int index = indexById(next.request().getRequestId());
        if (index < 0 || committed[index] == null) throw new RecordNotFoundException("Request not found.");
        CommittedRequest previous = committed[index];
        if (previous.match() != next.match() || !previous.submissionId().equals(next.submissionId())
                || !previous.request().getRequesterId().equals(next.request().getRequesterId())) {
            throw new InvalidInputException("The original match and owner are immutable.");
        }
        validateLifecycle(next, index);
        requests[index] = next.request();
        committed[index] = next;
    }

    private void validateLifecycle(CommittedRequest next, int replaced) throws InvalidInputException, DuplicateRecordException {
        next.lifecycle().validate(next.request());
        for (int i = 0; i < count; i++) {
            if (i == replaced || committed[i] == null) continue;
            var previous = committed[i].lifecycle();
            for (Invitation invitation : next.lifecycle().invitations()) {
                if (previous.findInvitation(invitation.id()) != null) throw duplicateLifecycleId();
            }
            for (StudentResponse response : next.lifecycle().responses()) {
                for (StudentResponse other : previous.responses()) if (response.id().equals(other.id())) throw duplicateLifecycleId();
            }
            for (CollaborationConnection connection : next.lifecycle().connections()) {
                for (CollaborationConnection other : previous.connections()) if (connection.id().equals(other.id())) throw duplicateLifecycleId();
            }
            if (next.lifecycle().summary() != null && previous.summary() != null
                    && next.lifecycle().summary().id().equals(previous.summary().id())) throw duplicateLifecycleId();
        }
    }

    private static DuplicateRecordException duplicateLifecycleId() {
        return new DuplicateRecordException("Duplicate request lifecycle ID.");
    }

    private void checkInsert(HelpRequest request)
            throws InvalidInputException, DuplicateRecordException, RepositoryFullException {
        if (request == null) throw new InvalidInputException("A help request is required.");
        if (indexById(request.getRequestId()) >= 0) throw new DuplicateRecordException("A help request with that ID already exists.");
        if (count == requests.length) throw new RepositoryFullException("The request repository is full.");
    }

    public synchronized HelpRequest findById(String requestId) throws RecordNotFoundException {
        int index = indexById(requestId);
        if (index < 0) throw new RecordNotFoundException("No help request found with that ID.");
        return requests[index];
    }

    public synchronized CommittedRequest findOwned(String owner, String requestId) throws RecordNotFoundException {
        int index = indexById(requestId);
        if (index < 0 || committed[index] == null || !requests[index].getRequesterId().equals(owner)) {
            throw new RecordNotFoundException("Request not found.");
        }
        return committed[index];
    }

    public synchronized CommittedRequest findSubmission(String owner, String submission) {
        for (int i = 0; i < count; i++) {
            if (committed[i] != null && requests[i].getRequesterId().equals(owner)
                    && committed[i].submissionId().equals(submission)) return committed[i];
        }
        return null;
    }

    public synchronized HelpRequest[] getAll() { return Arrays.copyOf(requests, count); }
    public synchronized int getCount() { return count; }

    public synchronized CommittedRequest[] getCommitted() {
        CommittedRequest[] result = new CommittedRequest[count];
        int active = 0;
        for (int i = 0; i < count; i++) if (committed[i] != null) result[active++] = committed[i];
        return Arrays.copyOf(result, active);
    }

    private int indexById(String id) {
        for (int i = 0; i < count; i++) if (requests[i].getRequestId().equals(id)) return i;
        return -1;
    }
}
