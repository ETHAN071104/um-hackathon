package service.ai;

import java.net.URI;

public final class AiConfiguration {
    private static final String DEFAULT_BASE_URL = "https://api.openai.com/v1";
    private static final String DEFAULT_MODEL = "gpt-4o-mini";
    private static final String OPENROUTER_BASE = "https://openrouter.ai/api/v1";

    private final String apiKey;
    private final URI endpoint;
    private final String model;

    private AiConfiguration(String apiKey, URI endpoint, String model) {
        this.apiKey = apiKey;
        this.endpoint = endpoint;
        this.model = model;
    }

    public static AiConfiguration fromEnvironment() {
        return choose(System.getenv("RETRIEVER_AI_API_KEY"), System.getenv("OPENROUTER_API_KEY"),
                System.getenv("RETRIEVER_AI_BASE_URL"), System.getenv("RETRIEVER_AI_MODEL"));
    }

    static AiConfiguration choose(String key, String routerKey, String base, String model) {
        if (key != null && !key.isBlank()) return create(key, base, model);
        if (routerKey == null || routerKey.isBlank()) return null;
        String routerBase = base == null || base.isBlank() ? OPENROUTER_BASE : base.strip().replaceFirst("/+$", "");
        if (!OPENROUTER_BASE.equalsIgnoreCase(routerBase)) throw invalidConfiguration();
        return create(routerKey, OPENROUTER_BASE, model);
    }

    public static AiConfiguration create(String apiKey, String baseUrl, String model) {
        if (apiKey == null || apiKey.isBlank()) return null;
        String key = apiKey.strip();
        if (!key.matches("[\\x21-\\x7e]{1,1024}")) throw invalidConfiguration();
        String base = baseUrl == null || baseUrl.isBlank() ? DEFAULT_BASE_URL : baseUrl.strip();
        try {
            URI uri = URI.create(base);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                    || uri.getRawQuery() != null || uri.getRawFragment() != null) {
                throw invalidConfiguration();
            }
            String fallbackModel = "openrouter.ai".equalsIgnoreCase(uri.getHost()) ? "openai/gpt-4o-mini" : DEFAULT_MODEL;
            String modelName = model == null || model.isBlank() ? fallbackModel : model.strip();
            if (modelName.length() > 160 || modelName.codePoints().anyMatch(Character::isISOControl)) {
                throw invalidConfiguration();
            }
            return new AiConfiguration(key, URI.create(base.replaceFirst("/+$", "") + "/chat/completions"),
                    modelName);
        } catch (IllegalArgumentException exception) {
            throw invalidConfiguration();
        }
    }

    private static IllegalArgumentException invalidConfiguration() {
        return new IllegalArgumentException("Invalid AI provider configuration.");
    }

    String apiKey() { return apiKey; }
    URI endpoint() { return endpoint; }
    String model() { return model; }
    boolean openRouter() { return "openrouter.ai".equalsIgnoreCase(endpoint.getHost()); }
}
