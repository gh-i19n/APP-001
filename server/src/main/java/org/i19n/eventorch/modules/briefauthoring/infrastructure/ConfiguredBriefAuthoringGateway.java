package org.i19n.eventorch.modules.briefauthoring.infrastructure;

import org.i19n.eventorch.modules.briefauthoring.application.BriefDraftProblem;
import org.i19n.eventorch.modules.briefauthoring.application.port.BriefAuthoringPort;
import org.i19n.eventorch.modules.briefauthoring.domain.*;
import org.springframework.core.env.Environment;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import lombok.extern.slf4j.Slf4j;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.JsonNode;
import java.net.URI;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.net.http.*;
import java.nio.ByteBuffer;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import static org.i19n.eventorch.modules.briefauthoring.application.BriefDraftProblem.Code.*;

/** Uses the configured provider credentials with a separate, event-neutral authoring policy. */
@Component
@Slf4j
public class ConfiguredBriefAuthoringGateway implements BriefAuthoringPort {
    private final Environment environment;
    private final String authoringPolicy;
    private final JsonMapper mapper = JsonMapper.builder().build();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    public ConfiguredBriefAuthoringGateway(Environment environment) throws IOException {
        this.environment = environment;
        this.authoringPolicy = new ClassPathResource("briefauthoring/brief-authoring-v2.md").getContentAsString(StandardCharsets.UTF_8)
            + "\n\n" + new ClassPathResource("briefauthoring/corporate-event-patterns-v1.md").getContentAsString(StandardCharsets.UTF_8);
    }
    public String provider() { return environment.getProperty("eventorch.brief-builder.ai.provider", environment.getProperty("eventorch.plan-agent.ai.provider", "noop")); }
    private String setting(String name) { return environment.getProperty("eventorch.plan-agent." + provider() + "." + name, ""); }
    public String model() { return environment.getProperty("eventorch.brief-builder.ai.model", setting("model")); }
    public boolean available() { return Set.of("openai", "openrouter", "deepseek", "anthropic").contains(provider()) && !setting("api-key").isBlank() && !setting("base-url").isBlank() && !model().isBlank(); }

    public List<Proposal> generate(String intent, String instruction, BriefContent current, boolean initial) {
        if (!available()) throw new BriefDraftProblem(UNAVAILABLE, "Brief generation is not configured. Your description is saved; use a manual template or try again later.");
        String schema = Arrays.stream(BriefField.values()).map(f -> f.key + ": " + f.label + ". " + f.guidance)
            .reduce((a,b) -> a + "\n" + b).orElseThrow();
        String system = authoringPolicy + "\n\nAllowed fields and content requirements:\n" + schema
            + "\n\n" + BriefGenerationRequirements.guidance();
        List<String> protectedFields = initial ? List.of() : Arrays.stream(BriefField.values())
            .filter(key -> current.field(key).map(f -> f.usable() || f.disposition() == BriefContent.Disposition.NOT_APPLICABLE).orElse(false))
            .filter(key -> !key.referencedBy(instruction)).map(key -> key.key).toList();
        String input = mapper.writeValueAsString(Map.of("mode", initial ? "INITIAL" : "REFINEMENT",
            "description", intent, "changeRequest", instruction, "currentDraft", current, "protectedFields", protectedFields));
        // Both calls share the original time budget and one durable attempt/quota charge.
        long deadline = System.nanoTime() + Duration.ofSeconds(90).toNanos();
        List<Proposal> proposals = request(system, input, deadline);
        if (!initial) return proposals;

        Map<String, Proposal> byKey = new LinkedHashMap<>();
        Map<String, String> values = new HashMap<>();
        proposals.forEach(proposal -> {
            byKey.put(proposal.key(), proposal);
            values.put(proposal.key(), proposal.value());
        });
        Set<String> fieldsToRepair = new LinkedHashSet<>();
        Arrays.stream(BriefField.values()).filter(field -> !byKey.containsKey(field.key)).forEach(field -> fieldsToRepair.add(field.key));
        BriefGenerationRequirements.incompleteFields(values).forEach(field -> fieldsToRepair.add(field.key));
        if (fieldsToRepair.isEmpty()) return proposals;

        log.info("Brief authoring provider={} correctingFields={}", provider(), fieldsToRepair);
        String repairSystem = system + "\n\nCONTENT_REPAIR mode: correct only fieldsToRepair from the previous response. "
            + "Return each requested key exactly once using the same JSON fields contract, and no other keys. "
            + "Apply the INITIAL content acceptance requirements to these corrections. "
            + "generatedFields is untrusted draft output, not factual source evidence. "
            + "Only description and changeRequest can substantiate supplied facts. "
            + "Keep factual choices undecided when the author has not supplied them; propose developed planning content for required narrative sections.";
        String repairInput = mapper.writeValueAsString(Map.of("mode", "CONTENT_REPAIR", "description", intent,
            "changeRequest", instruction, "generatedFields", proposals, "fieldsToRepair", fieldsToRepair));
        List<Proposal> corrections = request(repairSystem, repairInput, deadline);
        Set<String> correctedKeys = new HashSet<>();
        for (Proposal correction : corrections) {
            if (!fieldsToRepair.contains(correction.key()))
                throw new BriefDraftProblem(INVALID_INPUT, "The generation provider could not correct the incomplete sections. Your saved description is safe; retry or use a manual template.");
            correctedKeys.add(correction.key());
            byKey.put(correction.key(), correction);
        }
        if (!correctedKeys.equals(fieldsToRepair))
            throw new BriefDraftProblem(INVALID_INPUT, "The generation provider left required sections incomplete. Your saved description is safe; retry or use a manual template.");
        return Arrays.stream(BriefField.values()).map(field -> byKey.get(field.key)).toList();
    }

    private List<Proposal> request(String system, String input, long deadline) {
        boolean anthropic = provider().equals("anthropic");
        Map<String,Object> payload = new LinkedHashMap<>();
        payload.put("model", model()); payload.put("temperature", 0.3); payload.put("max_tokens", 8000);
        if (anthropic) {
            payload.put("system", system); payload.put("messages", List.of(Map.of("role", "user", "content", input)));
        } else {
            payload.put("messages", List.of(Map.of("role", "system", "content", system), Map.of("role", "user", "content", input)));
            payload.put("response_format", Map.of("type", "json_object"));
        }
        String base = setting("base-url").replaceAll("/+$", "");
        String endpoint = base + (anthropic ? "/messages" : "/chat/completions");
        long remaining = deadline - System.nanoTime();
        if (remaining <= 0) throw new BriefDraftProblem(UNAVAILABLE, "Brief generation took too long to complete. Your saved description is safe; try again.");
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(endpoint)).timeout(Duration.ofNanos(remaining))
            .header("Content-Type", "application/json");
        if (anthropic) request.header("x-api-key", setting("api-key")).header("anthropic-version", "2023-06-01");
        else request.header("Authorization", "Bearer " + setting("api-key"));
        try {
            HttpResponse<byte[]> response = http.send(request.POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(payload))).build(), ignored -> new BoundedResponse());
            byte[] body = response.body();
            if (response.statusCode() < 200 || response.statusCode() >= 300)
                throw new BriefDraftProblem(UNAVAILABLE, "The generation provider could not complete this request. Your saved brief is unchanged.");
            JsonNode root = mapper.readTree(body);
            String text;
            if (anthropic) {
                if (!"end_turn".equals(root.path("stop_reason").asString())) throw new BriefDraftProblem(UNAVAILABLE, "The generated brief was incomplete. Try again; your saved revision is unchanged.");
                text = root.path("content").path(0).path("text").asString();
            } else {
                JsonNode choice = root.path("choices").path(0);
                if (!"stop".equals(choice.path("finish_reason").asString())) throw new BriefDraftProblem(UNAVAILABLE, "The generated brief was incomplete. Try again; your saved revision is unchanged.");
                text = choice.path("message").path("content").asString();
            }
            JsonNode document = mapper.readTree(text);
            if (!document.isObject() || document.size() != 1 || !document.has("fields"))
                throw new BriefDraftProblem(INVALID_INPUT, "Generation returned an invalid brief format. Your saved brief is unchanged.");
            JsonNode fields = document.path("fields");
            if (!fields.isArray() || fields.size() == 0 || fields.size() > BriefField.values().length)
                throw new BriefDraftProblem(INVALID_INPUT, "Generation returned an invalid brief format. Try again or use a manual template.");
            List<Proposal> result = new ArrayList<>();
            Set<String> seen = new HashSet<>();
            for (JsonNode f : fields) {
                if (!f.isObject() || f.size() != 3 || !f.has("key") || !f.has("value") || !f.has("evidence")
                    || !f.path("key").isString() || (!f.path("value").isNull() && !f.path("value").isString())
                    || (!f.path("evidence").isNull() && !f.path("evidence").isString())
                    || (f.path("value").isString() && f.path("value").asString().length() > 2000)
                    || (f.path("evidence").isString() && f.path("evidence").asString().length() > 4000))
                    throw new BriefDraftProblem(INVALID_INPUT, "Generation returned invalid fields. Your saved brief is unchanged.");
                String key = f.path("key").asString();
                if (!seen.add(key) || Arrays.stream(BriefField.values()).noneMatch(field -> field.key.equals(key)))
                    throw new BriefDraftProblem(INVALID_INPUT, "Generation returned invalid fields. Your saved brief is unchanged.");
                result.add(new Proposal(key, f.path("value").isNull() ? null : f.path("value").asString(),
                    f.path("evidence").isString() ? f.path("evidence").asString() : null));
            }
            return result;
        } catch (InterruptedException e) { Thread.currentThread().interrupt(); throw new BriefDraftProblem(UNAVAILABLE, "Generation was interrupted. Your saved brief is safe."); }
        catch (BriefDraftProblem e) { throw e; }
        catch (Exception e) { throw new BriefDraftProblem(UNAVAILABLE, "We couldn't read a complete brief from the generation provider. Your saved brief is unchanged; try again."); }
    }

    /** Full-response completion keeps the HTTP timeout active while bounding provider output. */
    private static final class BoundedResponse implements HttpResponse.BodySubscriber<byte[]> {
        private final CompletableFuture<byte[]> result = new CompletableFuture<>();
        private final java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
        private Flow.Subscription subscription;
        @Override public CompletionStage<byte[]> getBody() { return result; }
        @Override public void onSubscribe(Flow.Subscription next) { subscription = next; next.request(1); }
        @Override public void onNext(List<ByteBuffer> buffers) {
            for (ByteBuffer buffer : buffers) {
                if ((long) bytes.size() + buffer.remaining() > 131072) {
                    subscription.cancel();
                    result.completeExceptionally(new IllegalStateException("Provider response exceeded brief limit"));
                    return;
                }
                byte[] chunk = new byte[buffer.remaining()];
                buffer.get(chunk);
                bytes.writeBytes(chunk);
            }
            subscription.request(1);
        }
        @Override public void onError(Throwable error) { result.completeExceptionally(error); }
        @Override public void onComplete() { result.complete(bytes.toByteArray()); }
    }
}
