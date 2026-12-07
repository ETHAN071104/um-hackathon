package model;

public enum MeetingArea {
    FSKTM("FSKTM"), UM_MAIN_GATE("UM Main Gate"), UNIVERSITY_LRT("Universiti LRT"),
    PJ_SENTRAL("PJ Sentral"), UMMC("University Malaya Medical Centre");

    private final String label;

    MeetingArea(String label) { this.label = label; }

    public String label() { return label; }
}
