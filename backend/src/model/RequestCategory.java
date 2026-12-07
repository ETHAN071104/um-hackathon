package model;

public enum RequestCategory {
    TECHNICAL("Technical", "Programming assistance, debugging, software setup, and code reviews."),
    ACADEMIC("Academic", "Course guidance, revision strategies, final-year projects, and internships."),
    COMPANION("Campus Companion", "Hackathon teammates, campus collaboration, and ride sharing.");

    private final String displayName;
    private final String description;

    RequestCategory(String displayName, String description) {
        this.displayName = displayName;
        this.description = description;
    }

    public String getDisplayName() { return displayName; }
    public String getDescription() { return description; }
}
