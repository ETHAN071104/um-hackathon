package service;

import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.RepositoryFullException;
import model.CapabilityProfile;
import model.CollaborationPreferences;
import model.ProfileSource;

import java.time.Instant;

public final class DemoSeeder {
    private static final String DEMO_PASSWORD = "RetrieverDemo!25";

    private DemoSeeder() {}

    public static void seed(AccountService accounts)
            throws InvalidInputException, RepositoryFullException, DataPersistenceException {
        Demo[] roster = {
                new Demo("Demo Requester", 1, "Computer Science", 85, 43, 55, true, "Java", "OOP", "Hackathons"),
                new Demo("Demo Helper A", 3, "Software Engineering", 92, 61, 46, true, "Java", "OOP", "Debugging", "Git", "Code review"),
                new Demo("Demo Helper B", 4, "Information Systems", 48, 91, 52, true, "FYP guidance", "Internships"),
                new Demo("Demo Helper C", 2, "Data Science", 56, 57, 93, true, "Teammate recruitment", "Ride sharing", "Git"),
                new Demo("Demo Aira Lin", 1, "Artificial Intelligence", 70, 50, 51, true, "Revision groups", "Java", "Code review"),
                new Demo("Demo Ben Liew", 4, "Computer Science", 88, 73, 35, false, "Linux", "Code review", "Java"),
                new Demo("Demo Citra Lau", 3, "Data Science", 72, 86, 50, true, "Statistics", "FYP guidance"),
                new Demo("Demo Dani Ng", 2, "Software Engineering", 50, 49, 72, false, "Version control", "Workshops"),
                new Demo("Demo Erin Koh", 4, "Information Systems", 58, 84, 65, true, "Internships", "Peer tutoring", "FYP guidance"),
                new Demo("Demo Farah Lim", 3, "Artificial Intelligence", 76, 56, 84, true, "Hackathons", "Team planning", "Code review"),
                new Demo("Demo Hari Lo", 1, "Computer Science", 41, 45, 78, true, "Study groups", "Campus events"),
                new Demo("Demo Iman Lee", 4, "Software Engineering", 95, 78, 49, true, "Testing", "Java", "Git", "Code review")
        };

        int created = 0;
        for (int i = 0; i < roster.length; i++) {
            Demo demo = roster[i];
            String matric = "DEMO-" + (101 + i);
            CapabilityProfile profile = matric.equals("DEMO-108")
                    ? new CapabilityProfile(0, 0, 0, new String[0], false)
                    : new CapabilityProfile(demo.technical(), demo.academic(), demo.companion(),
                            demo.tags(), true, ProfileSource.DEMO, CapabilityProfile.Notes.EMPTY, Instant.now());
            try {
                accounts.registerDemo(demo.name(), matric, demo.programme(), demo.year(), DEMO_PASSWORD, profile,
                        demo.available(), preferences(matric));
                created++;
            } catch (DuplicateRecordException exception) {
                System.out.println("Skipped existing matric number " + matric + ".");
            }
        }
        System.out.printf("Demo accounts created: %d. Existing accounts skipped: %d.%n", created, roster.length - created);
    }

    private static CollaborationPreferences preferences(String matric) throws InvalidInputException {
        String day = "2030-05-20";
        CollaborationPreferences.Hackathon hackathon = switch (matric) {
            case "DEMO-104", "DEMO-111" -> CollaborationPreferences.Hackathon.parse(day, "Developer", "IN_PERSON");
            case "DEMO-110" -> CollaborationPreferences.Hackathon.parse(day, "Designer", "ANY");
            default -> null;
        };
        CollaborationPreferences.Ride ride = switch (matric) {
            case "DEMO-104" -> CollaborationPreferences.Ride.parse(day, "08:30", "09:30", "UM_MAIN_GATE", "UNIVERSITY_LRT");
            case "DEMO-109" -> CollaborationPreferences.Ride.parse(day, "09:00", "10:00", "UM_MAIN_GATE", "UNIVERSITY_LRT");
            case "DEMO-110" -> CollaborationPreferences.Ride.parse(day, "08:30", "09:30", "UNIVERSITY_LRT", "UM_MAIN_GATE");
            default -> null;
        };
        return new CollaborationPreferences(hackathon, ride);
    }

    private record Demo(String name, int year, String programme, int technical, int academic, int companion,
                        boolean available, String... tags) {}
}
