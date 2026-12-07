import com.sun.net.httpserver.HttpServer;
import controller.ApiController;
import exception.DataPersistenceException;
import exception.InvalidInputException;
import exception.RepositoryFullException;
import model.MatchingPolicy;
import repository.RequestFileStore;
import repository.StudentFileStore;
import repository.SessionRepository;
import service.AccountService;
import service.DemoSeeder;
import service.OnboardingService;
import service.MatchingEngine;
import service.RequestClassifier;
import service.RequestService;
import service.RequestSummaryService;
import service.LifecyclePolicy;
import service.ai.AiConfiguration;
import service.ai.AiProvider;
import service.ai.OpenAiProvider;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.channels.FileChannel;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.util.Random;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

public final class Main {
    private static final int STUDENT_CAPACITY = 500;
    private static final int SESSION_CAPACITY = 1_000;
    private static final int REQUEST_CAPACITY = 1_000;

    public static void main(String[] args) {
        try {
            boolean seed = args.length == 1 && "--seed-demo".equals(args[0]);
            String defaultFile = seed ? "data/demo/students.txt" : "data/students.txt";
            String studentFile = System.getenv().getOrDefault("RETRIEVER_STUDENT_FILE", defaultFile);
            Pattern pattern = Pattern.compile(System.getenv().getOrDefault("RETRIEVER_MATRIC_PATTERN",
                    AccountService.DEFAULT_MATRIC_PATTERN));
            Path studentPath = Path.of(studentFile).toAbsolutePath().normalize();
            StudentFileStore store = new StudentFileStore(studentPath);
            try (FileChannel ownership = store.acquireOwnership()) {
                AccountService accounts = new AccountService(store, STUDENT_CAPACITY, pattern);
                if (seed) DemoSeeder.seed(accounts);
                else {
                    Path requestPath = Path.of(System.getenv().getOrDefault("RETRIEVER_REQUEST_FILE",
                            studentPath.resolveSibling("requests.txt").toString())).toAbsolutePath().normalize();
                    if (requestPath.equals(studentPath)) throw new IllegalArgumentException("Use separate student and request snapshots.");
                    RequestFileStore requestStore = new RequestFileStore(requestPath);
                    try (FileChannel requestOwnership = requestStore.acquireOwnership()) {
                        serve(accounts, requestStore);
                    }
                }
            }
        } catch (IOException | DataPersistenceException | InvalidInputException | RepositoryFullException
                 | IllegalArgumentException exception) {
            System.err.println("Could not start Retriever Backend: " + exception.getMessage());
            System.exit(1);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        }
    }

    private static void serve(AccountService accounts, RequestFileStore requestStore) throws IOException, InterruptedException,
            DataPersistenceException, InvalidInputException {
        int seconds = Integer.parseInt(System.getenv().getOrDefault("RETRIEVER_SESSION_SECONDS", "28800"));
        if (seconds < 1 || seconds > 86_400) throw new IllegalArgumentException("Session lifetime must be 1–86400 seconds.");
        int port = Integer.parseInt(System.getenv().getOrDefault("RETRIEVER_HTTP_PORT", "8080"));
        if (port < 1 || port > 65_535) throw new IllegalArgumentException("Choose a valid loopback HTTP port.");
        SessionRepository sessions = new SessionRepository(SESSION_CAPACITY, Duration.ofSeconds(seconds), Clock.systemUTC());
        Clock clock = Clock.systemUTC();
        AiProvider provider = aiProvider();
        OnboardingService onboarding = new OnboardingService(accounts, provider, STUDENT_CAPACITY, clock,
                OnboardingService.DEFAULT_COOLDOWN, OnboardingService.DEFAULT_LIFETIME);
        RequestClassifier classifier = new RequestClassifier(provider, clock, STUDENT_CAPACITY);
        RequestService requests = new RequestService(accounts, requestStore, classifier,
                new MatchingEngine(new Random(), MatchingPolicy.HISTORY_WINDOW), clock, REQUEST_CAPACITY,
                LifecyclePolicy.fromEnvironment());
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        var workers = Executors.newFixedThreadPool(4);
        server.setExecutor(workers);
        server.createContext("/", new ApiController(accounts, sessions, onboarding, classifier, requests,
                new RequestSummaryService(requests, provider, clock), clock));
        server.start();
        System.out.printf("Retriever Backend listening on http://localhost:%d (%d student records loaded)%n",
                port, accounts.getCount());
        try {
            new CountDownLatch(1).await();
        } finally {
            server.stop(0);
            workers.shutdownNow();
        }
    }

    private static AiProvider aiProvider() {
        try {
            AiConfiguration configuration = AiConfiguration.fromEnvironment();
            return configuration == null ? null : new OpenAiProvider(configuration);
        } catch (IllegalArgumentException exception) {
            System.err.println("AI analysis disabled because its configuration is invalid.");
            return null;
        }
    }
}
