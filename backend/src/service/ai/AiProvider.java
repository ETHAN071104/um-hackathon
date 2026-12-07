package service.ai;

import exception.AiException;

/** Supplies the untrusted structured JSON result for a submitted description. */
@FunctionalInterface
public interface AiProvider {
    String analyze(String description) throws AiException;

    default String classifyRequest(String description) throws AiException {
        throw new AiException(AiException.Kind.UNAVAILABLE, "Request classification is unavailable.");
    }

    default String summarize(String question, String[] responses) throws AiException {
        throw new AiException(AiException.Kind.UNAVAILABLE, "Summary generation is unavailable. You can still read the original responses.");
    }
}
