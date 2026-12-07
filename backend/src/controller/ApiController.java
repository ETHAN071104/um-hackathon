package controller;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import exception.AiException;
import exception.AuthenticationException;
import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.LifecycleException;
import exception.ProfileProposalException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import model.RequestCategory;
import repository.SessionRepository;
import service.AccountService;
import service.OnboardingService;
import service.RequestClassifier;
import service.RequestService;
import service.RequestSummaryService;
import util.Json;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.StringJoiner;

public final class ApiController implements HttpHandler {
    private static final System.Logger LOGGER = System.getLogger(ApiController.class.getName());
    private final AccountController accounts;
    private final OnboardingController onboarding;
    private final RequestController requests;
    private final LifecycleController lifecycle;

    public ApiController(AccountService accounts, SessionRepository sessions, OnboardingService onboarding) {
        this(accounts, sessions, onboarding, null, null);
    }

    public ApiController(AccountService accounts, SessionRepository sessions, OnboardingService onboarding,
                         RequestClassifier classifier, RequestService requests) {
        this(accounts, sessions, onboarding, classifier, requests,
                requests == null ? null : new RequestSummaryService(requests, null, Clock.systemUTC()), Clock.systemUTC());
    }

    public ApiController(AccountService accounts, SessionRepository sessions, OnboardingService onboarding,
                         RequestClassifier classifier, RequestService requests, RequestSummaryService summaries, Clock clock) {
        this.accounts = new AccountController(accounts, sessions);
        this.onboarding = new OnboardingController(this.accounts, onboarding);
        this.requests = requests == null ? null : new RequestController(this.accounts, accounts, classifier, requests);
        this.lifecycle = requests == null ? null : new LifecycleController(this.accounts, accounts, requests, summaries, clock);
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        try (exchange) {
            Response response;
            try {
                response = route(exchange);
            } catch (AuthenticationException exception) {
                exchange.getResponseHeaders().set("WWW-Authenticate", "Bearer realm=\"Retriever\"");
                response = error(401, exception.getMessage());
            } catch (InvalidInputException exception) {
                response = error(400, exception.getMessage());
            } catch (DuplicateRecordException exception) {
                response = error(409, exception.getMessage());
            } catch (LifecycleException exception) {
                response = error(exception.kind() == LifecycleException.Kind.EXPIRED ? 410 : 409, exception.getMessage());
            } catch (RecordNotFoundException exception) {
                response = error(404, exception.getMessage());
            } catch (RepositoryFullException exception) {
                response = error(503, exception.getMessage());
            } catch (AiException exception) {
                int status = switch (exception.getKind()) {
                    case UNAVAILABLE -> 503;
                    case TIMEOUT -> 504;
                    case INVALID_RESPONSE -> 502;
                    case RATE_LIMITED -> 429;
                };
                response = error(status, exception.getMessage());
            } catch (ProfileProposalException exception) {
                int status = switch (exception.getKind()) {
                    case NOT_FOUND -> 404;
                    case EXPIRED -> 410;
                    case SUPERSEDED -> 409;
                };
                response = error(status, exception.getMessage());
            } catch (AccountController.RequestBodyException exception) {
                response = error(exception.status, exception.getMessage());
            } catch (DataPersistenceException exception) {
                LOGGER.log(System.Logger.Level.ERROR, "A snapshot could not be saved.");
                response = error(500, "Could not save changes. Try again.");
            } catch (RuntimeException exception) {
                LOGGER.log(System.Logger.Level.ERROR, "API request failed: " + exception.getClass().getSimpleName());
                response = error(500, "Internal server error.");
            }

            byte[] body = response.json().getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
            exchange.getResponseHeaders().set("Cache-Control", "no-store");
            if ("HEAD".equals(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(response.status(), -1);
            } else {
                exchange.sendResponseHeaders(response.status(), body.length);
                exchange.getResponseBody().write(body);
            }
        }
    }

    private Response route(HttpExchange exchange) throws IOException, AuthenticationException, InvalidInputException,
            DuplicateRecordException, RepositoryFullException, DataPersistenceException, RecordNotFoundException,
            AccountController.RequestBodyException, AiException, ProfileProposalException, LifecycleException {
        String path = exchange.getRequestURI().getRawPath();
        String allowed = switch (path) {
            case "/api/health", "/api/categories", "/api/auth/me", "/api/ai/status" -> "GET";
            case "/api/auth/register", "/api/auth/login", "/api/auth/logout", "/api/profile/analyze",
                 "/api/profile/manual", "/api/profile/confirm", "/api/profile/discard" -> "POST";
            case "/api/profile" -> "GET, PATCH";
            case "/api/profile/availability" -> "PATCH";
            default -> requests == null ? null : requests.methods(path);
        };
        if (allowed == null && lifecycle != null) allowed = lifecycle.methods(path);
        if (allowed == null) {
            return error(404, "Endpoint not found.");
        }
        String method = exchange.getRequestMethod();
        boolean permitted = false;
        for (String option : allowed.split(", ")) {
            if (option.equals(method)) permitted = true;
        }
        if (!permitted) {
            exchange.getResponseHeaders().set("Allow", allowed);
            return error(405, "Method not allowed.");
        }
        return switch (path) {
            case "/api/health" -> new Response(200, "{\"status\":\"ok\",\"service\":\"Retriever Backend\",\"phase\":1}");
            case "/api/categories" -> new Response(200, categoriesJson());
            case "/api/auth/register" -> new Response(201, accounts.register(exchange));
            case "/api/auth/login" -> new Response(200, accounts.login(exchange));
            case "/api/auth/logout" -> new Response(200, accounts.logout(exchange));
            case "/api/auth/me" -> new Response(200, accounts.account(exchange));
            case "/api/profile" -> new Response(200, "GET".equals(method)
                    ? accounts.account(exchange) : accounts.updateProfile(exchange));
            case "/api/profile/availability" -> new Response(200, accounts.updateAvailability(exchange));
            case "/api/ai/status" -> new Response(200, onboarding.status());
            case "/api/profile/analyze" -> new Response(200, onboarding.analyze(exchange));
            case "/api/profile/manual" -> new Response(200, onboarding.manual(exchange));
            case "/api/profile/confirm" -> new Response(200, onboarding.confirm(exchange));
            case "/api/profile/discard" -> new Response(200, onboarding.discard(exchange));
            default -> lifecycle.methods(path) == null ? requests.route(exchange, path, method) : lifecycle.route(exchange, path, method);
        };
    }

    private static String categoriesJson() {
        StringJoiner categories = new StringJoiner(",", "[", "]");
        for (RequestCategory category : RequestCategory.values()) {
            categories.add("{\"id\":" + Json.quote(category.name())
                    + ",\"name\":" + Json.quote(category.getDisplayName())
                    + ",\"description\":" + Json.quote(category.getDescription()) + "}");
        }
        return categories.toString();
    }

    private static Response error(int status, String message) {
        return new Response(status, "{\"error\":" + Json.quote(message) + "}");
    }

    record Response(int status, String json) {}
}
