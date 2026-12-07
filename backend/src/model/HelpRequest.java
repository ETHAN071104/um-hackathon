package model;

import exception.InvalidInputException;
import exception.LifecycleException;
import util.Validation;

import java.time.Instant;

public abstract class HelpRequest {
    private final String requestId;
    private final String requesterId;
    private final RequestForm form;
    private final String[] essentialSkills;
    private final String[] preferredSkills;
    private final ClassificationSource source;
    private final Instant createdAt;
    private RequestStatus status = RequestStatus.OPEN;

    protected HelpRequest(String requestId, String requesterId, RequestForm form, ClassificationSource source,
                          Instant createdAt) throws InvalidInputException {
        this.requestId = Validation.requiredText(requestId, "Request ID");
        this.requesterId = Validation.requiredText(requesterId, "Requester ID");
        this.form = form.validate(true);
        this.essentialSkills = SkillTags.parse(this.form.essentialSkills());
        this.preferredSkills = SkillTags.parse(this.form.preferredSkills());
        if (createdAt == null || source == null) throw new InvalidInputException("Request time and source are required.");
        this.source = source;
        this.createdAt = createdAt;
    }

    public static HelpRequest create(String id, String owner, RequestForm form, ClassificationSource source, Instant time)
            throws InvalidInputException {
        if (form.category() == null) throw new InvalidInputException("Choose a request category.");
        return switch (form.category()) {
            case TECHNICAL -> new TechnicalRequest(id, owner, form, source, time);
            case ACADEMIC -> new AcademicRequest(id, owner, form, source, time);
            case COMPANION -> new CompanionRequest(id, owner, form, source, time);
        };
    }

    public String getRequestId() { return requestId; }
    public String getRequesterId() { return requesterId; }
    public String getTitle() { return form.title(); }
    public String getDescription() { return form.description(); }
    public RequestForm getForm() { return form; }
    public String[] getEssentialSkills() { return essentialSkills.clone(); }
    public String[] getPreferredSkills() { return preferredSkills.clone(); }
    public ClassificationSource getSource() { return source; }
    public Instant getCreatedAt() { return createdAt; }
    public synchronized RequestStatus getStatus() { return status; }

    public synchronized boolean isClosed() {
        return status == RequestStatus.RESOLVED || status == RequestStatus.CANCELLED || status == RequestStatus.EXPIRED;
    }

    public static HelpRequest restore(String id, String owner, RequestForm form, ClassificationSource source,
                                      Instant time, RequestStatus status) throws InvalidInputException {
        HelpRequest request = create(id, owner, form, source, time);
        request.status = status;
        return request;
    }

    public synchronized HelpRequest withStatus(RequestStatus next) throws InvalidInputException, LifecycleException {
        if (status == next) return this;
        boolean allowed = switch (next) {
            case MATCHED -> status == RequestStatus.OPEN;
            case IN_PROGRESS -> status == RequestStatus.MATCHED;
            case RESOLVED -> status == RequestStatus.IN_PROGRESS;
            case CANCELLED -> !isClosed();
            default -> false;
        };
        if (!allowed) throw LifecycleException.conflict("This request cannot make that transition.");
        return restore(requestId, requesterId, form, source, createdAt, next);
    }

    public synchronized void cancel() throws InvalidInputException {
        if (status != RequestStatus.OPEN) throw new InvalidInputException("Only an open request can be cancelled.");
        status = RequestStatus.CANCELLED;
    }

    public synchronized void markMatched() throws InvalidInputException {
        if (status != RequestStatus.OPEN) throw new InvalidInputException("Only an open request can be matched.");
        status = RequestStatus.MATCHED;
    }

    public final boolean meetsCategoryCriteria(Student candidate) {
        return meetsCategoryCriteria(candidate, false);
    }

    public abstract RequestCategory getCategory();
    public abstract boolean meetsCategoryCriteria(Student candidate, boolean fallback);

    protected boolean relevantSkills(String[] candidateSkills, boolean otherRelevantEvidence) {
        for (String tag : essentialSkills) {
            if (!SkillTags.contains(candidateSkills, tag)) return false;
        }
        if (essentialSkills.length > 0 || otherRelevantEvidence) return true;
        for (String tag : preferredSkills) {
            if (SkillTags.contains(candidateSkills, tag)) return true;
        }
        return false;
    }
}
