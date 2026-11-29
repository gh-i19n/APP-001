package org.i19n.eventorch.modules.briefauthoring.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.briefauthoring.application.port.*;
import org.i19n.eventorch.modules.briefauthoring.domain.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.math.BigDecimal;
import java.util.*;
import static org.i19n.eventorch.modules.briefauthoring.application.BriefDraftProblem.Code.*;
import static org.i19n.eventorch.modules.briefauthoring.domain.BriefContent.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class BriefDraftService {
    private final BriefDraftStore store;
    private final BriefAuthoringPort generator;
    private final PlatformTransactionManager transactions;
    private final JsonMapper mapper = JsonMapper.builder().build();
    @Value("${eventorch.brief-builder.session-daily-limit:10}") private int sessionLimit;
    @Value("${eventorch.brief-builder.global-daily-limit:100}") private int globalLimit;
    public record Definition(String key, int chapter, String label, String guidance) {}
    public record AttemptView(UUID id, String status, boolean active, boolean applied, String errorCode, String message, BriefContent proposal) {}
    public record RevisionView(int revision, Instant createdAt) {}
    public record View(UUID id, String intent, String lifecycle, int revision, Instant expiresAt,
                       BriefContent content, BriefPlanningEligibility eligibility, AttemptView attempt,
                       List<Definition> definitions, List<RevisionView> history, boolean generationAvailable) {}
    public record Edit(String key, String value, Disposition disposition) {}
    public record Snapshot(UUID id, int revision, String intent, BriefContent content) {}

    @Transactional
    public String bootstrap(String client) {
        byte[] bytes = new byte[32]; new SecureRandom().nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        store.bootstrap(hash(token), hash(client));
        return token;
    }
    public static String hash(String value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    public String sessionHash(String capability) {
        if (capability == null || !capability.matches("[A-Za-z0-9_-]{43}")) throw new BriefDraftProblem(NOT_FOUND, "This brief is not available in this browser.");
        return hash(capability);
    }
    @Transactional
    public View create(String capability, UUID key, String intent, boolean manual) {
        String session = sessionHash(capability);
        store.requireSession(session);
        store.lockSession(session);
        intent = instruction(intent);
        if (intent.length() < 10) throw new BriefDraftProblem(INVALID_INPUT, "Describe the event in at least 10 characters, including its kind or purpose.");
        String requestHash = hash(intent + "\n" + manual);
        var existing = store.byCreationKey(session, key);
        if (existing.isPresent()) {
            if (!existing.get().inputHash().equals(requestHash)) throw new BriefDraftProblem(CONFLICT, "This request key belongs to another description.");
            return view(owned(capability, existing.get().id(), false, false));
        }
        var draft = store.insert(session, key, requestHash, intent);
        if (manual) store.saveRevision(draft.id(), 0, json(BriefContent.blank(intent)));
        else {
            store.lockQuota(session, sessionLimit, globalLimit);
            store.enqueue(draft.id(), session, key, requestHash, 0, intent);
        }
        return view(store.find(draft.id(), false).orElseThrow());
    }
    @Transactional(readOnly = true)
    public View get(String capability, UUID id) { return view(owned(capability, id, false, false)); }

    @Transactional
    public View generate(String capability, UUID id, int revision, UUID key, String text) {
        var draft = owned(capability, id, true, true);
        text = instruction(text);
        boolean retryingInitialGeneration = revision == 0 && store.latestAttempt(id)
            .filter(attempt -> Set.of("FAILED_RETRYABLE", "FAILED_FINAL", "CANCELLED", "SUPERSEDED").contains(attempt.status()))
            .isPresent();
        if (text.isBlank() && !retryingInitialGeneration)
            throw new BriefDraftProblem(INVALID_INPUT, "Describe the change you want to make.");
        String requestHash = hash(revision + "\n" + text);
        var repeated = store.byKey(id, key);
        if (repeated.isPresent()) {
            if (!repeated.get().requestHash().equals(requestHash)) throw new BriefDraftProblem(CONFLICT, "This generation key belongs to another change.");
            return view(draft);
        }
        requireRevision(draft, revision);
        if (revision >= 100) throw new BriefDraftProblem(RATE_LIMITED, "This draft has reached its revision limit. Download it and start a new draft.");
        if (store.latestAttempt(id).filter(BriefDraftStore.Attempt::active).isPresent()) throw new BriefDraftProblem(CONFLICT, "Generation is already running.");
        store.lockQuota(draft.sessionHash(), sessionLimit, globalLimit);
        store.enqueue(id, draft.sessionHash(), key, requestHash, revision, text);
        return view(draft);
    }
    @Transactional
    public View save(String capability, UUID id, int expected, List<Edit> edits, Integer restore, UUID proposalId) {
        var draft = owned(capability, id, true, true);
        requireRevision(draft, expected);
        if ((restore != null ? 1 : 0) + (proposalId != null ? 1 : 0) + (edits != null ? 1 : 0) != 1)
            throw new BriefDraftProblem(INVALID_INPUT, "Choose one edit, restore or refinement action.");
        BriefContent content;
        if (restore != null) content = read(store.revision(id, restore).orElseThrow(() -> new BriefDraftProblem(NOT_FOUND, "That revision is unavailable.")).contentJson());
        else if (proposalId != null) {
            var attempt = store.attempt(id, proposalId).orElseThrow(() -> new BriefDraftProblem(NOT_FOUND, "Refinement not found."));
            if (attempt.applied()) return view(draft);
            if (!attempt.status().equals("SUCCEEDED") || attempt.baseRevision() != expected || attempt.candidateJson() == null)
                throw new BriefDraftProblem(CONFLICT, "This refinement no longer matches the saved brief. Generate it again from the latest revision.");
            content = read(attempt.candidateJson());
            store.markApplied(proposalId);
        } else content = applyEdits(current(draft), edits);
        validate(content);
        store.saveRevision(id, expected, json(content));
        return view(store.find(id, false).orElseThrow());
    }
    @Transactional
    public View cancel(String capability, UUID id, UUID attempt) {
        var draft = owned(capability, id, true, true);
        store.cancel(id, attempt);
        return view(draft);
    }
    @Transactional
    public View dismiss(String capability, UUID id, UUID attempt) {
        var draft = owned(capability, id, true, true);
        store.dismiss(id, attempt);
        return view(draft);
    }
    @Transactional
    public void delete(String capability, UUID id) {
        String session = sessionHash(capability);
        var draft = store.find(id, true).orElse(null);
        if (draft == null || !draft.sessionHash().equals(session)) throw new BriefDraftProblem(NOT_FOUND, "This brief is not available in this browser.");
        if (draft.lifecycle().equals("CONVERTED")) throw new BriefDraftProblem(CONFLICT, "This brief has already moved into an event. Manage its source in that workspace.");
        store.delete(id);
    }
    @Transactional
    public Snapshot exportSnapshot(String capability, UUID id, int revision) {
        var draft = owned(capability, id, false, false);
        store.limitExport(draft.sessionHash());
        return new Snapshot(id, revision, draft.intent(), read(store.revision(id, revision)
            .orElseThrow(() -> new BriefDraftProblem(NOT_FOUND, "Save a brief revision before downloading.")).contentJson()));
    }
    /** Called only inside the importing application's event-creation transaction. */
    public Snapshot handoff(String capability, UUID id, int revision) {
        var draft = owned(capability, id, true, true);
        requireRevision(draft, revision);
        if (store.latestAttempt(id).filter(BriefDraftStore.Attempt::active).isPresent()) throw new BriefDraftProblem(CONFLICT, "Finish or cancel generation before creating the event.");
        BriefContent content = current(draft);
        validate(content);
        if (!BriefPlanningEligibility.evaluate(content, draft.intent()).status().equals("SUPPORTED"))
            throw new BriefDraftProblem(INVALID_INPUT, "This brief is not yet eligible for corporate event planning. Keep editing or download it.");
        if (content.supplied(BriefField.PURPOSE) == null)
            throw new BriefDraftProblem(INVALID_INPUT, "Provide or adopt the event's purpose before creating an event.");
        return new Snapshot(id, revision, draft.intent(), content);
    }
    public BriefDraftStore.Draft owned(String capability, UUID id, boolean lock, boolean editable) {
        String session = sessionHash(capability);
        var draft = store.find(id, lock).orElseThrow(() -> new BriefDraftProblem(NOT_FOUND, "This brief is not available in this browser."));
        if (!MessageDigest.isEqual(session.getBytes(StandardCharsets.US_ASCII), draft.sessionHash().getBytes(StandardCharsets.US_ASCII)))
            throw new BriefDraftProblem(NOT_FOUND, "This brief is not available in this browser.");
        if (!draft.expiresAt().isAfter(Instant.now()) || draft.lifecycle().equals("DELETED"))
            throw new BriefDraftProblem(EXPIRED, "This brief has expired or was deleted. Start a new brief or use an exported copy.");
        store.requireSession(session);
        if (editable && !draft.lifecycle().equals("ACTIVE")) throw new BriefDraftProblem(CONFLICT, "This brief has already moved into an event. Open that event to continue.");
        return draft;
    }
    private void requireRevision(BriefDraftStore.Draft draft, int revision) {
        if (draft.revision() != revision) throw new BriefDraftProblem(CONFLICT, "A newer revision is saved. Reload before applying your changes.");
    }
    public BriefContent read(String json) { return mapper.readValue(json, BriefContent.class).upgraded().withCleanTitle(); }
    public String json(BriefContent content) { return mapper.writeValueAsString(content); }
    private BriefContent current(BriefDraftStore.Draft draft) {
        return store.revision(draft.id(), draft.revision()).map(r -> read(r.contentJson())).orElse(BriefContent.blank(draft.intent()));
    }
    private View view(BriefDraftStore.Draft draft) {
        BriefContent content = draft.revision() == 0 ? null : current(draft);
        AttemptView attempt = store.latestAttempt(draft.id()).map(a -> new AttemptView(a.id(), a.status(), a.active(), a.applied(), a.errorCode(), a.message(),
            a.status().equals("SUCCEEDED") && !a.applied() && a.candidateJson() != null ? read(a.candidateJson()) : null)).orElse(null);
        return new View(draft.id(), draft.intent(), draft.lifecycle(), draft.revision(), draft.expiresAt(), content,
            BriefPlanningEligibility.evaluate(content == null ? BriefContent.blank(draft.intent()) : content, draft.intent()), attempt,
            Arrays.stream(BriefField.values()).map(f -> new Definition(f.key, f.chapter, f.label, f.guidance)).toList(),
            store.revisions(draft.id()).stream().map(r -> new RevisionView(r.revision(), r.createdAt())).toList(), generator.available());
    }
    private BriefContent applyEdits(BriefContent current, List<Edit> edits) {
        if (edits.size() > BriefField.values().length) throw new BriefDraftProblem(INVALID_INPUT, "Too many field edits.");
        Map<String, Field> fields = new LinkedHashMap<>(); current.fields().forEach(f -> fields.put(f.key(), f));
        Set<String> seen = new HashSet<>();
        for (Edit edit : edits) {
            BriefField.fromKey(edit.key());
            if (!seen.add(edit.key())) throw new BriefDraftProblem(INVALID_INPUT, "A field can only be edited once per save.");
            Field prior = fields.get(edit.key());
            String value = edit.value() == null || edit.value().isBlank() ? null : edit.value().strip();
            if (edit.key().equals(BriefField.EVENT_NAME.key)) value = cleanTitle(value);
            if (value != null && value.length() > 2000) throw new BriefDraftProblem(INVALID_INPUT, "Keep each brief field under 2,000 characters.");
            Disposition disposition = edit.disposition() == null ? Disposition.PROVIDED : edit.disposition();
            if (disposition == Disposition.NOT_APPLICABLE || disposition == Disposition.UNKNOWN || value == null) {
                fields.put(edit.key(), new Field(edit.key(), null, disposition == Disposition.NOT_APPLICABLE ? disposition : Disposition.UNKNOWN, Origin.USER_EDIT, null));
            } else if (!Objects.equals(prior.value(), value)) {
                fields.put(edit.key(), new Field(edit.key(), value, Disposition.PROVIDED, Origin.USER_EDIT, value));
            } else if (prior.origin() == Origin.AI_SUGGESTION) {
                fields.put(edit.key(), new Field(edit.key(), value, disposition == Disposition.PROPOSED ? disposition : Disposition.ADOPTED, prior.origin(), prior.evidence()));
            } else fields.put(edit.key(), prior);
        }
        return new BriefContent(CURRENT_SCHEMA, List.copyOf(fields.values()));
    }
    public void validate(BriefContent content) {
        if (!CURRENT_SCHEMA.equals(content.schemaVersion()) || content.fields().size() != BriefField.values().length)
            throw new BriefDraftProblem(INVALID_INPUT, "The generated brief did not match the standard format. Retry or edit a manual template.");
        Set<String> keys = new HashSet<>();
        for (Field field : content.fields()) {
            BriefField key = BriefField.fromKey(field.key());
            if (!keys.add(key.key) || field.disposition() == null || field.origin() == null || (field.value() != null && field.value().length() > 2000))
                throw new BriefDraftProblem(INVALID_INPUT, "The brief contains an invalid field.");
            validateField(key, field);
        }
        String start = content.supplied(BriefField.START_DATE), end = content.supplied(BriefField.END_DATE);
        if (start != null && end != null && LocalDate.parse(end).isBefore(LocalDate.parse(start))) throw new BriefDraftProblem(INVALID_INPUT, "The end date must be on or after the start date.");
    }
    private void validateField(BriefField key, Field field) {
        if (!field.usable()) return;
        if (Set.of(BriefField.EVENT_NAME, BriefField.HOST, BriefField.VENUE, BriefField.CITY, BriefField.COUNTRY).contains(key) && field.value().length() > 200)
            throw new BriefDraftProblem(INVALID_INPUT, "Keep " + key.label + " under 200 characters; put further detail in the relevant notes.");
        try {
            switch (key) {
                case START_DATE, END_DATE -> {
                    if (!field.value().matches("[0-9]{4}-[0-9]{2}-[0-9]{2}") || LocalDate.parse(field.value()).getYear() < 1) throw new IllegalArgumentException();
                }
                case TIMEZONE -> { if (field.value().length() > 50) throw new IllegalArgumentException(); ZoneId.of(field.value()); }
                case CURRENCY -> Currency.getInstance(field.value());
                case ONSITE_COUNT, ONLINE_COUNT -> { int count = Integer.parseInt(field.value()); if (count < 0 || count > 10_000_000) throw new IllegalArgumentException(); }
                case BUDGET -> {
                    if (!field.value().matches("[0-9]+(?:\\.[0-9]{1,2})?")) throw new IllegalArgumentException();
                    BigDecimal amount = new BigDecimal(field.value());
                    if (amount.compareTo(new BigDecimal("9999999999.99")) > 0) throw new IllegalArgumentException();
                }
                default -> { }
            }
        } catch (RuntimeException error) { throw new BriefDraftProblem(INVALID_INPUT, "Check " + key.label + ". Use an exact value within the planning limits here, or move a range/estimate to the notes."); }
    }
    private String instruction(String value) {
        if (value == null || value.length() > 4000) throw new BriefDraftProblem(INVALID_INPUT, "Keep descriptions and refinement requests under 4,000 characters.");
        return value.strip();
    }

    public void process(BriefDraftStore.Attempt attempt) {
        long started = System.nanoTime();
        try {
            var draft = store.find(attempt.draftId(), false).orElseThrow();
            if (!draft.lifecycle().equals("ACTIVE") || draft.revision() != attempt.baseRevision() || !draft.expiresAt().isAfter(Instant.now())) {
                store.finish(attempt.id(), "SUPERSEDED", null, "REVISION_CHANGED", "Your brief changed before generation started. Your latest revision is safe.", false); return;
            }
            if (!generator.available()) throw new BriefDraftProblem(UNAVAILABLE, "Brief generation is unavailable. Your description is saved. Try again later or start with a manual template.");
            BriefContent base = current(draft);
            boolean initial = attempt.baseRevision() == 0;
            List<BriefAuthoringPort.Proposal> proposals = generator.generate(draft.intent(), attempt.instruction(), base, initial);
            store.stage(attempt.id(), generator.provider(), generator.model());
            Map<String, BriefAuthoringPort.Proposal> changes = new HashMap<>();
            for (var p : proposals) {
                BriefField.fromKey(p.key());
                if (changes.put(p.key(), p) != null || (p.value() != null && p.value().length() > 2000)) throw new BriefDraftProblem(INVALID_INPUT, "Generation returned invalid fields. Your saved brief is unchanged.");
            }
            if (changes.isEmpty()) throw new BriefDraftProblem(INVALID_INPUT, "No usable brief content was generated. Try again or edit a manual template.");
            if (initial && changes.size() != BriefField.values().length)
                throw new BriefDraftProblem(INVALID_INPUT, "The provider returned an incomplete brief outline. Try again or use a manual template; your description is saved.");
            String supplied = draft.intent() + "\n" + attempt.instruction();
            List<Field> fields = base.fields().stream().map(prior -> {
                var p = changes.get(prior.key());
                if (p == null) return prior;
                String value = p.value() == null || p.value().isBlank() ? null : p.value().strip();
                if (p.key().equals(BriefField.EVENT_NAME.key)) value = cleanTitle(value);
                if (Objects.equals(prior.value(), value)) return prior;
                BriefField key = BriefField.fromKey(prior.key());
                if (!initial && (prior.usable() || prior.disposition() == Disposition.NOT_APPLICABLE)
                    && !key.referencedBy(attempt.instruction())) return prior;
                if (value == null) return new Field(p.key(), null, Disposition.UNKNOWN, Origin.AI_SUGGESTION, null);
                boolean explicit = BriefSourceEvidence.supports(key, value, p.evidence(), supplied);
                if (key.requiresSourceEvidence() && !explicit)
                    return new Field(p.key(), null, Disposition.UNKNOWN, Origin.AI_SUGGESTION, null);
                Field field = new Field(p.key(), value, explicit ? Disposition.PROVIDED : Disposition.PROPOSED,
                    explicit ? Origin.USER_INPUT : Origin.AI_SUGGESTION, explicit ? p.evidence() : null);
                try { validateField(BriefField.fromKey(field.key()), field); return field; }
                catch (BriefDraftProblem invalid) { return new Field(field.key(), null, Disposition.UNKNOWN, field.origin(), null); }
            }).toList();
            final BriefContent candidate = new BriefContent(CURRENT_SCHEMA, fields);
            validate(candidate);
            if (!initial && candidate.fields().equals(base.fields()))
                throw new BriefDraftProblem(INVALID_INPUT, "No changes were proposed. Name the field you want to change, or supply a new detail. Your saved revision is unchanged.");
            if (initial) {
                var incomplete = BriefGenerationRequirements.incomplete(candidate);
                if (!incomplete.isEmpty()) {
                    var sections = String.join(", ", incomplete.stream().limit(3).toList());
                    String nextStep = incomplete.contains(BriefField.DEADLINES.label)
                        ? " Planning milestones can be proposed while event dates remain undecided."
                        : " These sections need developed planning content.";
                    throw new BriefDraftProblem(INVALID_INPUT,
                        "The generation provider left required content incomplete in " + sections + "."
                            + nextStep + " Your saved description is safe. Retry generation or use a manual template.");
                }
            }
            new TransactionTemplate(transactions).executeWithoutResult(tx -> {
                var currentDraft = store.find(attempt.draftId(), true).orElse(null);
                var currentAttempt = store.attempt(attempt.draftId(), attempt.id()).orElse(null);
                if (currentAttempt == null || !currentAttempt.active()) return;
                if (currentDraft == null || !currentDraft.lifecycle().equals("ACTIVE") || !currentDraft.expiresAt().isAfter(Instant.now()) || currentDraft.revision() != attempt.baseRevision()) {
                    store.finish(attempt.id(), "SUPERSEDED", null, "REVISION_CHANGED", "The brief changed during generation. Your latest saved revision is unchanged.", false); return;
                }
                if (initial) store.saveRevision(attempt.draftId(), 0, json(candidate));
                store.finish(attempt.id(), "SUCCEEDED", initial ? null : json(candidate), null,
                    initial ? "Your draft brief is ready to review." : "Review the suggested changes before applying them.", initial);
            });
        } catch (Exception error) {
            String code = error instanceof BriefDraftProblem p ? p.code().name() : "GENERATION_FAILED";
            log.warn("Brief authoring attempt={} draft={} provider={} failure={}", attempt.id(), attempt.draftId(), generator.provider(), code);
            store.finish(attempt.id(), "FAILED_RETRYABLE", null, code,
                error instanceof BriefDraftProblem ? error.getMessage() : "We couldn't finish generating the brief. Your saved description and revisions are safe; try again.", false);
        } finally {
            log.info("Brief authoring attempt={} draft={} provider={} durationMs={}", attempt.id(), attempt.draftId(), generator.provider(), (System.nanoTime() - started) / 1_000_000);
        }
    }
}
