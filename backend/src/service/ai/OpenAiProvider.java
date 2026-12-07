package service.ai;

import exception.AiException;
import exception.InvalidInputException;
import util.Json;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Flow;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

public final class OpenAiProvider implements AiProvider {
    private static final int MAX_RESPONSE_BYTES = 65_536;

    private final AiConfiguration configuration;
    private final HttpClient client;
    private final Duration timeout;

    public OpenAiProvider(AiConfiguration configuration) {
        this(configuration, HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NEVER).build(), Duration.ofSeconds(20));
    }

    OpenAiProvider(AiConfiguration configuration, HttpClient client, Duration timeout) {
        this.configuration = configuration;
        this.client = client;
        this.timeout = timeout;
    }

    @Override
    public String analyze(String description) throws AiException {
        return completion(ProfilePrompt.requestBody(configuration, description));
    }

    @Override
    public String classifyRequest(String description) throws AiException {
        return completion(RequestPrompt.requestBody(configuration, description));
    }

    @Override
    public String summarize(String question, String[] responses) throws AiException {
        return completion(SummaryPrompt.requestBody(configuration, question, responses));
    }

    private String completion(String body) throws AiException {
        HttpRequest request = HttpRequest.newBuilder(configuration.endpoint()).timeout(timeout)
                .header("Authorization", "Bearer " + configuration.apiKey())
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        CompletableFuture<HttpResponse<byte[]>> pending = client.sendAsync(request, ignored -> new BoundedBody());
        HttpResponse<byte[]> response;
        try {
            response = pending.get(timeout.toMillis(), TimeUnit.MILLISECONDS);
        } catch (TimeoutException exception) {
            pending.cancel(true);
            throw timedOut();
        } catch (InterruptedException exception) {
            pending.cancel(true);
            Thread.currentThread().interrupt();
            throw unavailable();
        } catch (ExecutionException exception) {
            Throwable cause = exception.getCause();
            if (cause instanceof HttpTimeoutException) throw timedOut();
            if (cause instanceof ResponseTooLargeException) throw AiProfileOutput.invalid();
            throw unavailable();
        }

        int status = response.statusCode();
        if (status == 429) {
            throw new AiException(AiException.Kind.UNAVAILABLE, "The AI provider is rate limited. Try again later or use manual onboarding.");
        }
        if (status == 408 || status == 504) throw timedOut();
        if (status < 200 || status >= 300) throw unavailable();
        return readCompletion(response.body());
    }

    private static String readCompletion(byte[] bytes) throws AiException {
        try {
            String raw = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes)).toString();
            Object[] choices = Json.parseDocument(raw).array("choices");
            if (choices.length != 1 || !(choices[0] instanceof Json.Fields choice)
                    || !"stop".equals(choice.text("finish_reason"))) throw AiProfileOutput.invalid();
            Json.Fields message = choice.object("message");
            if (message.hasValue("refusal")) throw AiProfileOutput.invalid();
            return message.text("content");
        } catch (CharacterCodingException | InvalidInputException exception) {
            throw AiProfileOutput.invalid();
        }
    }

    private static AiException unavailable() {
        return new AiException(AiException.Kind.UNAVAILABLE, "The AI provider is unavailable. Try again or use manual onboarding.");
    }

    private static AiException timedOut() {
        return new AiException(AiException.Kind.TIMEOUT, "AI analysis timed out. Try again or use manual onboarding.");
    }

    private static final class ResponseTooLargeException extends IOException {}

    /** List is specified by JDK HTTP transport. The only retained data is bounded response bytes. */
    private static final class BoundedBody implements HttpResponse.BodySubscriber<byte[]> {
        private final CompletableFuture<byte[]> body = new CompletableFuture<>();
        private final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        private Flow.Subscription subscription;

        @Override public CompletionStage<byte[]> getBody() { return body; }

        @Override public void onSubscribe(Flow.Subscription value) {
            subscription = value;
            value.request(1);
        }

        @Override public void onNext(List<ByteBuffer> buffers) {
            for (ByteBuffer buffer : buffers) {
                if (buffer.remaining() > MAX_RESPONSE_BYTES - bytes.size()) {
                    body.completeExceptionally(new ResponseTooLargeException());
                    subscription.cancel();
                    return;
                }
                byte[] chunk = new byte[buffer.remaining()];
                buffer.get(chunk);
                bytes.writeBytes(chunk);
            }
            subscription.request(1);
        }

        @Override public void onComplete() { body.complete(bytes.toByteArray()); }
        @Override public void onError(Throwable failure) { body.completeExceptionally(failure); }
    }
}
