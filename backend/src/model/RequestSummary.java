package model;

import java.time.Instant;

public record RequestSummary(String id, String requestId, Instant generatedAt, String[] sourceResponseIds,
                             Content content) {
    public RequestSummary {
        sourceResponseIds = sourceResponseIds.clone();
    }

    @Override public String[] sourceResponseIds() { return sourceResponseIds.clone(); }

    public int sourceResponseCount() { return sourceResponseIds.length; }

    public record Content(String title, String overview, String[] keyPoints, String[] actionSteps,
                          String[] differences, String[] limitations) {
        public Content {
            keyPoints = keyPoints.clone();
            actionSteps = actionSteps.clone();
            differences = differences.clone();
            limitations = limitations.clone();
        }

        @Override public String[] keyPoints() { return keyPoints.clone(); }
        @Override public String[] actionSteps() { return actionSteps.clone(); }
        @Override public String[] differences() { return differences.clone(); }
        @Override public String[] limitations() { return limitations.clone(); }
    }
}
