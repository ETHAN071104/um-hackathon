package model;

import exception.InvalidInputException;
import util.Validation;

public final class Student {
    private final String studentId;
    private final String matricNumber;
    private final String fullName;
    private final int yearOfStudy;
    private final String programme;
    private final CapabilityProfile capabilityProfile;
    private final boolean available;
    private final PasswordCredential credential;
    private final boolean demo;
    private final CollaborationPreferences collaborationPreferences;

    public Student(String studentId, String matricNumber, String fullName, int yearOfStudy,
                   String programme, CapabilityProfile capabilityProfile, boolean available)
            throws InvalidInputException {
        this(studentId, matricNumber, fullName, yearOfStudy, programme, capabilityProfile, available, null, false);
    }

    public Student(String studentId, String matricNumber, String fullName, int yearOfStudy,
                   String programme, CapabilityProfile capabilityProfile, boolean available,
                   PasswordCredential credential, boolean demo) throws InvalidInputException {
        this(studentId, matricNumber, fullName, yearOfStudy, programme, capabilityProfile, available, credential, demo,
                CollaborationPreferences.NONE);
    }

    public Student(String studentId, String matricNumber, String fullName, int yearOfStudy,
                   String programme, CapabilityProfile capabilityProfile, boolean available,
                   PasswordCredential credential, boolean demo, CollaborationPreferences collaborationPreferences)
            throws InvalidInputException {
        this.studentId = Validation.requiredText(studentId, "Student ID");
        this.matricNumber = Validation.requiredText(matricNumber, "Matric number");
        this.fullName = Validation.requiredText(fullName, "Full name");
        this.programme = Validation.requiredText(programme, "Programme");
        if (yearOfStudy < 1) {
            throw new InvalidInputException("Year of study must be at least 1.");
        }
        if (capabilityProfile == null) {
            throw new InvalidInputException("A capability profile is required.");
        }
        this.yearOfStudy = yearOfStudy;
        this.capabilityProfile = capabilityProfile;
        this.available = available;
        this.credential = credential;
        this.demo = demo;
        if (collaborationPreferences == null) throw new InvalidInputException("Collaboration preferences are required.");
        this.collaborationPreferences = collaborationPreferences;
    }

    public String getStudentId() { return studentId; }
    public String getMatricNumber() { return matricNumber; }
    public String getFullName() { return fullName; }
    public int getYearOfStudy() { return yearOfStudy; }
    public String getProgramme() { return programme; }
    public CapabilityProfile getCapabilityProfile() { return capabilityProfile; }
    public boolean isAvailable() { return available; }
    public PasswordCredential getCredential() { return credential; }
    public boolean isDemo() { return demo; }
    public CollaborationPreferences getCollaborationPreferences() { return collaborationPreferences; }

    public Student withDetails(String fullName, String programme, int yearOfStudy, boolean available)
            throws InvalidInputException {
        return new Student(studentId, matricNumber, fullName, yearOfStudy, programme, capabilityProfile, available,
                credential, demo, collaborationPreferences);
    }

    public Student withCapabilityProfile(CapabilityProfile profile) throws InvalidInputException {
        return new Student(studentId, matricNumber, fullName, yearOfStudy, programme, profile, available,
                credential, demo, collaborationPreferences);
    }

    public Student withCollaborationPreferences(CollaborationPreferences preferences) throws InvalidInputException {
        return new Student(studentId, matricNumber, fullName, yearOfStudy, programme, capabilityProfile, available,
                credential, demo, preferences);
    }
}
