package service;

import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.LifecycleException;
import exception.RecordNotFoundException;
import model.CollaborationConnection;
import model.CollaborationPreferences;
import model.CommittedRequest;
import model.CompanionRequest;
import model.CompanionType;
import model.HelpRequest;
import model.Invitation;
import model.InvitationStatus;
import model.MatchResult;
import model.MatchingPolicy;
import model.RequestCategory;
import model.RequestLifecycle;
import model.RequestStatus;
import model.SkillTags;
import model.Student;
import model.StudentResponse;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.UUID;

public final class RequestLifecycleService {
    public enum Action { READ, ACCEPT, DECLINE, WITHDRAW }
    private final RequestService requests;
    private final AccountService accounts;
    private final MatchingEngine matching;
    private final Clock clock;
    private final LifecyclePolicy policy;

    RequestLifecycleService(RequestService requests, AccountService accounts, MatchingEngine matching,
                            Clock clock, LifecyclePolicy policy) {
        this.requests = requests;
        this.accounts = accounts;
        this.matching = matching;
        this.clock = clock;
        this.policy = policy;
    }

    Student[] availableCandidates(Instant now) {
        Student[] students = accounts.studentSnapshot();
        CommittedRequest[] history = requests.snapshot();
        Student[] result = new Student[students.length];
        int count = 0;
        for (Student candidate : students) {
            if (activeFor(candidate.getStudentId(), now, history) < policy.maxActivePerHelper()) result[count++] = candidate;
        }
        return Arrays.copyOf(result, count);
    }

    Invitation[] createInvitations(HelpRequest request, String[] selected, MatchResult.Tier[] tiers, Instant now) {
        Invitation[] invitations = new Invitation[selected.length];
        for (int i = 0; i < selected.length; i++) {
            invitations[i] = new Invitation(id(), request.getRequestId(), selected[i], request.getRequesterId(), tiers[i],
                    now, now.plus(policy.invitationLifetime()), InvitationStatus.PENDING, null, null);
        }
        return invitations;
    }

    public int workload(String student, Instant now) {
        return activeFor(student, now, requests.snapshot());
    }

    private static int activeFor(String student, Instant now, CommittedRequest[] history) {
        int count = 0;
        for (CommittedRequest record : history) {
            Invitation invite = record.lifecycle().findHelper(student);
            if (!record.request().isClosed() && invite != null && invite.active(now)) count++;
        }
        return count;
    }

    public InvitationView[] inbox(String helper) {
        synchronized (requests) {
            CommittedRequest[] all = requests.snapshot();
            InvitationView[] result = new InvitationView[all.length];
            int count = 0;
            for (int i = all.length - 1; i >= 0; i--) {
                Invitation invite = all[i].lifecycle().findHelper(helper);
                if (invite != null) result[count++] = view(all[i], invite);
            }
            return Arrays.copyOf(result, count);
        }
    }

    public int unread(String helper) {
        int count = 0;
        for (InvitationView item : inbox(helper)) if (item.invitation().readAt() == null) count++;
        return count;
    }

    public InvitationView act(String helper, String invitationId, Action action) throws RecordNotFoundException,
            LifecycleException, InvalidInputException, DataPersistenceException, DuplicateRecordException {
        synchronized (requests) {
            InvitationView owned = ownedInvitation(helper, invitationId);
            Invitation invitation = owned.invitation();
            CommittedRequest record = owned.record();
            Instant now = clock.instant();
            if (action == Action.READ) {
                return saveInvitation(record, invitation, invitation.read(now), record.request());
            }
            if ((action == Action.ACCEPT && invitation.status() == InvitationStatus.ACCEPTED)
                    || (action == Action.DECLINE && invitation.status() == InvitationStatus.DECLINED)
                    || (action == Action.WITHDRAW && invitation.status() == InvitationStatus.WITHDRAWN)) return owned;
            requireOpen(record.request());
            if (action == Action.WITHDRAW) {
                return saveInvitation(record, invitation, invitation.complete(InvitationStatus.WITHDRAWN), record.request());
            }

            boolean accept = action == Action.ACCEPT;
            Invitation updated = invitation.decide(accept, now);
            if (!accept) return saveInvitation(record, invitation, updated, record.request());
            synchronized (accounts) {
                requireEligible(record.request(), invitation);
                if (workload(helper, now) > policy.maxActivePerHelper()) {
                    throw LifecycleException.conflict("Your current invitation workload is full.");
                }
                return saveInvitation(record, invitation, updated, record.request().withStatus(RequestStatus.IN_PROGRESS));
            }
        }
    }

    private InvitationView saveInvitation(CommittedRequest record, Invitation previous, Invitation next, HelpRequest request)
            throws InvalidInputException, DataPersistenceException, DuplicateRecordException, RecordNotFoundException {
        if (previous == next) return view(record, previous);
        CommittedRequest updated = requests.replace(record, request, record.lifecycle().update(next));
        return view(updated, next);
    }

    public StudentResponse respond(String helper, String invitationId, String body) throws RecordNotFoundException,
            LifecycleException, InvalidInputException, DataPersistenceException, DuplicateRecordException {
        String content = StudentResponse.validateContent(body);
        synchronized (requests) {
            InvitationView owned = ownedInvitation(helper, invitationId);
            CommittedRequest record = owned.record();
            StudentResponse previous = record.lifecycle().responseTo(invitationId);
            if (previous != null) {
                if (previous.content().equals(content)) return previous;
                throw LifecycleException.conflict("You already submitted a response to this invitation.");
            }
            requireOpen(record.request());
            if (record.request().getCategory() == RequestCategory.COMPANION) {
                throw LifecycleException.conflict("Companion invitations use collaboration consent.");
            }
            Invitation completed = owned.invitation().complete(InvitationStatus.RESPONDED);
            StudentResponse response = new StudentResponse(id(), record.request().getRequestId(), invitationId, helper,
                    content, clock.instant());
            requests.replace(record, record.request(), record.lifecycle().addResponse(completed, response));
            return response;
        }
    }

    public int activate(String owner, String requestId) throws RecordNotFoundException, LifecycleException, InvalidInputException,
            DataPersistenceException, DuplicateRecordException {
        synchronized (requests) {
            CommittedRequest record = requests.get(owner, requestId);
            if (record.lifecycle().activated()) return 0;
            requireOpen(record.request());
            synchronized (accounts) {
                String[] initial = record.match().getSelectedIds();
                MatchResult.Tier[] tiers = record.match().getSelectedTiers();
                String[] selected = new String[initial.length];
                MatchResult.Tier[] selectedTiers = new MatchResult.Tier[initial.length];
                int count = 0;
                Instant now = clock.instant();
                for (int i = 0; i < initial.length; i++) {
                    try {
                        Student candidate = accounts.findById(initial[i]);
                        if (matching.eligible(record.request(), candidate, tiers[i])
                                && workload(initial[i], now) < policy.maxActivePerHelper()) {
                            selected[count] = initial[i];
                            selectedTiers[count++] = tiers[i];
                        }
                    } catch (RecordNotFoundException missing) {
                        // A historical selection may refer to a removed account.
                    }
                }
                Invitation[] invites = createInvitations(record.request(), Arrays.copyOf(selected, count),
                        Arrays.copyOf(selectedTiers, count), now);
                requests.replace(record, record.request(), record.lifecycle().append(invites));
                return count;
            }
        }
    }

    public Replacement rematch(String owner, String requestId) throws RecordNotFoundException, LifecycleException,
            InvalidInputException, DataPersistenceException, DuplicateRecordException {
        synchronized (requests) {
            CommittedRequest record = requests.get(owner, requestId);
            requireOpen(record.request());
            if (!record.lifecycle().activated()) throw LifecycleException.conflict("Activate the original invitations first.");
            Instant now = clock.instant();
            int slots = replacementSlots(record, now);
            if (slots == 0) return new Replacement(0, 0);
            synchronized (accounts) {
                MatchingEngine.Selection next = matching.selectCandidates(record.request(), availableCandidates(now),
                        requests.snapshot(), now, slots);
                Invitation[] invites = createInvitations(record.request(), next.ids(), next.tiers(), now);
                if (invites.length != 0) {
                    HelpRequest request = record.request().getStatus() == RequestStatus.OPEN
                            ? record.request().withStatus(RequestStatus.MATCHED) : record.request();
                    requests.replace(record, request, record.lifecycle().expireOutstanding(now).append(invites));
                }
                return new Replacement(invites.length, slots - invites.length);
            }
        }
    }

    public int replacementSlots(CommittedRequest record, Instant now) {
        if (record.request().isClosed() || !record.lifecycle().activated()) return 0;
        RequestLifecycle lifecycle = record.lifecycle();
        int occupied = lifecycle.responseCount() + lifecycle.connectionCount();
        for (Invitation invitation : lifecycle.invitations()) if (invitation.active(now)) occupied++;
        return Math.max(0, Math.min(MatchingPolicy.MAX_MATCHES - occupied, policy.maxAttempts() - lifecycle.invitationCount()));
    }

    public CommittedRequest close(String owner, String requestId, boolean resolved) throws RecordNotFoundException,
            LifecycleException, InvalidInputException, DataPersistenceException, DuplicateRecordException {
        synchronized (requests) {
            CommittedRequest record = requests.get(owner, requestId);
            RequestStatus status = resolved ? RequestStatus.RESOLVED : RequestStatus.CANCELLED;
            if (record.request().getStatus() == status) return record;
            if (resolved && record.lifecycle().responseCount() + record.lifecycle().connectionCount() == 0) {
                throw LifecycleException.conflict("Close without resolution if no response or collaboration was received.");
            }
            return requests.replace(record, record.request().withStatus(status),
                    record.lifecycle().append(new Invitation[0]).closeOutstanding(clock.instant()));
        }
    }

    public CollaborationConnection connect(String owner, String requestId, String invitationId)
            throws RecordNotFoundException, LifecycleException, InvalidInputException, DataPersistenceException, DuplicateRecordException {
        synchronized (requests) {
            CommittedRequest record = requests.get(owner, requestId);
            CollaborationConnection existing = record.lifecycle().connectionTo(invitationId);
            if (existing != null) return existing;
            if (!(record.request() instanceof CompanionRequest request)) {
                throw LifecycleException.conflict("Only Companion requests can create a collaboration.");
            }
            requireOpen(request);
            Invitation invite = record.lifecycle().findInvitation(invitationId);
            if (invite == null) throw new RecordNotFoundException("Invitation not found for this request.");
            Invitation completed = invite.complete(InvitationStatus.CONNECTED);
            synchronized (accounts) {
                Student student = requireEligible(request, invite);
                Instant now = clock.instant();
                boolean ride = request.getCompanionType() == CompanionType.RIDE_SHARING;
                if (ride && record.lifecycle().connectionCount() != 0 || record.lifecycle().connectionCount() == 3) {
                    throw LifecycleException.conflict("This request already has the maximum collaborators.");
                }
                String start = "", end = "", role = "";
                if (ride) {
                    CollaborationPreferences.Ride offer = student.getCollaborationPreferences().ride();
                    LocalTime proposedStart = LocalTime.parse(request.getForm().startTime());
                    LocalTime proposedEnd = LocalTime.parse(request.getForm().endTime());
                    start = (offer.from().isAfter(proposedStart) ? offer.from() : proposedStart).toString();
                    end = (offer.until().isBefore(proposedEnd) ? offer.until() : proposedEnd).toString();
                } else {
                    role = student.getCollaborationPreferences().hackathon().role();
                }
                CollaborationConnection connection = new CollaborationConnection(id(), requestId, invitationId, owner,
                        student.getStudentId(), request.getCompanionType(), invite.respondedAt(), now, role, start, end,
                        sharedSkills(request, student));
                RequestLifecycle next = record.lifecycle().addConnection(completed, connection);
                requests.replace(record, ride ? request.withStatus(RequestStatus.RESOLVED) : request,
                        ride ? next.closeOutstanding(now) : next);
                return connection;
            }
        }
    }

    public ConnectionView[] connections(String participant) {
        synchronized (requests) {
            CommittedRequest[] all = requests.snapshot();
            ConnectionView[] result = new ConnectionView[all.length * MatchingPolicy.MAX_MATCHES];
            int count = 0;
            for (CommittedRequest record : all) {
                for (CollaborationConnection item : record.lifecycle().connections()) {
                    if (item.requesterId().equals(participant) || item.helperId().equals(participant)) {
                        result[count++] = new ConnectionView(record.request(), item);
                    }
                }
            }
            return Arrays.copyOf(result, count);
        }
    }

    private Student requireEligible(HelpRequest request, Invitation invite) throws LifecycleException, RecordNotFoundException {
        Student student = accounts.findById(invite.helperId());
        if (!matching.eligible(request, student, invite.tier())) {
            throw LifecycleException.conflict("Availability, profile, or collaboration preferences no longer meet the requirements.");
        }
        return student;
    }

    private InvitationView ownedInvitation(String helper, String id) throws RecordNotFoundException {
        for (CommittedRequest record : requests.snapshot()) {
            Invitation invite = record.lifecycle().findInvitation(id);
            if (invite != null && invite.helperId().equals(helper)) return view(record, invite);
        }
        throw new RecordNotFoundException("Invitation not found.");
    }

    private static InvitationView view(CommittedRequest record, Invitation invite) {
        return new InvitationView(record, invite, record.lifecycle().responseTo(invite.id()));
    }

    private static String[] sharedSkills(HelpRequest request, Student student) {
        String[] tags = student.getCapabilityProfile().getSkillTags();
        String[] essential = request.getEssentialSkills();
        String[] preferred = request.getPreferredSkills();
        String[] relevant = new String[tags.length];
        int count = 0;
        for (String tag : tags) {
            if (SkillTags.contains(essential, tag) || SkillTags.contains(preferred, tag)) relevant[count++] = tag;
        }
        return Arrays.copyOf(relevant, count);
    }

    static void requireOpen(HelpRequest request) throws LifecycleException {
        if (request.isClosed()) throw LifecycleException.conflict("This request is closed.");
    }

    private static String id() { return UUID.randomUUID().toString(); }

    public record InvitationView(CommittedRequest record, Invitation invitation, StudentResponse response) {}
    public record ConnectionView(HelpRequest request, CollaborationConnection connection) {}
    public record Replacement(int added, int slotsRemaining) {}
}
