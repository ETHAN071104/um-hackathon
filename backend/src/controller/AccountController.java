package controller;

import com.sun.net.httpserver.HttpExchange;
import exception.AuthenticationException;
import exception.DataPersistenceException;
import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import model.Student;
import model.UserSession;
import repository.SessionRepository;
import service.AccountService;
import util.Json;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;

final class AccountController {
    static final int MAX_BODY_BYTES = 8192;

    private final AccountService accounts;
    private final SessionRepository sessions;

    AccountController(AccountService accounts, SessionRepository sessions) {
        this.accounts = accounts;
        this.sessions = sessions;
    }

    String register(HttpExchange exchange) throws IOException, InvalidInputException, DuplicateRecordException,
            DataPersistenceException, RepositoryFullException, RequestBodyException {
        Json.Fields fields = body(exchange);
        fields.allow("fullName", "matricNumber", "programme", "yearOfStudy", "password", "passwordConfirmation");
        return accountJson(accounts.register(fields.text("fullName"), fields.text("matricNumber"),
                fields.text("programme"), fields.integer("yearOfStudy"), fields.text("password"),
                fields.text("passwordConfirmation")));
    }

    String login(HttpExchange exchange) throws IOException, InvalidInputException, AuthenticationException,
            RepositoryFullException, RequestBodyException {
        Json.Fields fields = body(exchange);
        fields.allow("matricNumber", "password");
        Student student = accounts.authenticate(fields.text("matricNumber"), fields.text("password"));
        UserSession session = sessions.create(student.getStudentId());
        return "{\"token\":" + Json.quote(session.getToken()) + ",\"account\":" + accountJson(student) + "}";
    }

    String logout(HttpExchange exchange) throws AuthenticationException {
        sessions.revoke(bearerToken(exchange));
        return "{\"status\":\"ok\"}";
    }

    String account(HttpExchange exchange) throws AuthenticationException, RecordNotFoundException {
        return accountJson(accounts.findById(studentId(exchange)));
    }

    String updateProfile(HttpExchange exchange) throws IOException, AuthenticationException, InvalidInputException,
            DataPersistenceException, RecordNotFoundException, RequestBodyException {
        String studentId = studentId(exchange);
        Json.Fields fields = body(exchange);
        fields.allow("fullName", "programme", "yearOfStudy");
        return accountJson(accounts.updateProfile(studentId,
                fields.has("fullName") ? fields.text("fullName") : null,
                fields.has("programme") ? fields.text("programme") : null,
                fields.has("yearOfStudy") ? fields.integer("yearOfStudy") : null));
    }

    String updateAvailability(HttpExchange exchange) throws IOException, AuthenticationException, InvalidInputException,
            DataPersistenceException, RecordNotFoundException, RequestBodyException {
        String studentId = studentId(exchange);
        Json.Fields fields = body(exchange);
        fields.allow("available");
        return accountJson(accounts.updateAvailability(studentId, fields.flag("available")));
    }

    String studentId(HttpExchange exchange) throws AuthenticationException {
        return sessions.require(bearerToken(exchange)).getStudentId();
    }

    private static String bearerToken(HttpExchange exchange) throws AuthenticationException {
        var headers = exchange.getRequestHeaders().get("Authorization");
        if (headers == null || headers.size() != 1) throw new AuthenticationException("Sign in to continue.");
        String value = headers.get(0);
        if (value.length() != 50 || !value.regionMatches(true, 0, "Bearer ", 0, 7)
                || !value.substring(7).matches("[A-Za-z0-9_-]{43}")) {
            throw new AuthenticationException("Your session is invalid or has expired. Sign in again.");
        }
        return value.substring(7);
    }

    static Json.Fields body(HttpExchange exchange)
            throws IOException, InvalidInputException, RequestBodyException {
        return body(exchange, MAX_BODY_BYTES);
    }

    static Json.Fields body(HttpExchange exchange, int maxBytes)
            throws IOException, InvalidInputException, RequestBodyException {
        return Json.parseFields(bodyText(exchange, maxBytes));
    }

    static String bodyText(HttpExchange exchange, int maxBytes)
            throws IOException, InvalidInputException, RequestBodyException {
        String contentType = exchange.getRequestHeaders().getFirst("Content-Type");
        if (contentType == null || !"application/json".equalsIgnoreCase(contentType.split(";", 2)[0].trim())) {
            throw new RequestBodyException(415, "Send the request as application/json.");
        }
        byte[] bytes = exchange.getRequestBody().readNBytes(maxBytes + 1);
        if (bytes.length > maxBytes) throw new RequestBodyException(413, "Request body is too large.");
        try {
            return StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes)).toString();
        } catch (CharacterCodingException exception) {
            throw new InvalidInputException("Request body must use valid UTF-8.");
        }
    }

    static String accountJson(Student student) {
        return "{\"studentId\":" + Json.quote(student.getStudentId())
                + ",\"matricNumber\":" + Json.quote(student.getMatricNumber())
                + ",\"fullName\":" + Json.quote(student.getFullName())
                + ",\"programme\":" + Json.quote(student.getProgramme())
                + ",\"yearOfStudy\":" + student.getYearOfStudy()
                + ",\"available\":" + student.isAvailable()
                + ",\"demo\":" + student.isDemo()
                + ",\"capabilityProfile\":" + CapabilityJson.profile(student.getCapabilityProfile()) + "}";
    }

    static final class RequestBodyException extends Exception {
        final int status;

        RequestBodyException(int status, String message) {
            super(message);
            this.status = status;
        }
    }
}
