package controller;

import com.sun.net.httpserver.HttpExchange;
import exception.AiException;
import exception.AuthenticationException;
import exception.DataPersistenceException;
import exception.InvalidInputException;
import exception.ProfileProposalException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import service.OnboardingService;
import util.Json;

import java.io.IOException;

final class OnboardingController {
    // A supplementary character can occupy 12 JSON escape bytes.
    private static final int MAX_ANALYSIS_BODY_BYTES = 150_000;

    private final AccountController accounts;
    private final OnboardingService onboarding;

    OnboardingController(AccountController accounts, OnboardingService onboarding) {
        this.accounts = accounts;
        this.onboarding = onboarding;
    }

    String status() {
        return "{\"configured\":" + onboarding.isAiConfigured()
                + ",\"minMeaningfulCharacters\":" + OnboardingService.MIN_MEANINGFUL_CHARACTERS
                + ",\"maxCharacters\":" + OnboardingService.MAX_CHARACTERS + "}";
    }

    String analyze(HttpExchange exchange) throws AuthenticationException, IOException, InvalidInputException,
            AccountController.RequestBodyException, AiException, RepositoryFullException, ProfileProposalException {
        String studentId = accounts.studentId(exchange);
        Json.Fields fields = AccountController.body(exchange, MAX_ANALYSIS_BODY_BYTES);
        fields.allow("description");
        return CapabilityJson.proposal(onboarding.analyze(studentId, fields.text("description")));
    }

    String manual(HttpExchange exchange) throws AuthenticationException, IOException, InvalidInputException,
            AccountController.RequestBodyException, RepositoryFullException {
        String studentId = accounts.studentId(exchange);
        Json.Fields fields = AccountController.body(exchange);
        fields.allow("technicalLevel", "academicLevel", "companionLevel", "skills");
        return CapabilityJson.proposal(onboarding.manual(studentId, fields.integer("technicalLevel"),
                fields.integer("academicLevel"), fields.integer("companionLevel"), fields.text("skills")));
    }

    String confirm(HttpExchange exchange) throws AuthenticationException, IOException, InvalidInputException,
            AccountController.RequestBodyException, ProfileProposalException, DataPersistenceException, RecordNotFoundException {
        String studentId = accounts.studentId(exchange);
        return AccountController.accountJson(onboarding.confirm(studentId, proposalId(exchange)));
    }

    String discard(HttpExchange exchange) throws AuthenticationException, IOException, InvalidInputException,
            AccountController.RequestBodyException, ProfileProposalException {
        String studentId = accounts.studentId(exchange);
        onboarding.discard(studentId, proposalId(exchange));
        return "{\"status\":\"ok\"}";
    }

    private static String proposalId(HttpExchange exchange)
            throws IOException, InvalidInputException, AccountController.RequestBodyException {
        Json.Fields fields = AccountController.body(exchange);
        fields.allow("proposalId");
        return fields.text("proposalId");
    }
}
