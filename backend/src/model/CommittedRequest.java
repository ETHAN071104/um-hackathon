package model;

public record CommittedRequest(HelpRequest request, MatchResult match, String submissionId, RequestLifecycle lifecycle) {
    public CommittedRequest(HelpRequest request, MatchResult match, String submissionId) {
        this(request, match, submissionId, RequestLifecycle.UNACTIVATED);
    }
}
