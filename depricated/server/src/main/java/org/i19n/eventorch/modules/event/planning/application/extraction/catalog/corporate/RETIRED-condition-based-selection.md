# Retired: condition-based service selection

**Retired 2026-07-26, ADR-019 slice 5.** Quarantined per `CLAUDE.md` rule 5 —
this is historical record only. Nothing here may be cited as a requirement,
pattern, or source of truth, and no runtime, build, or test path depends on it.

Original locations:

- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/catalog/ServiceCondition.java`
  (moved alongside this note)
- `.../catalog/EventPlanningCatalog.java` — the `resolvedWorkstreams(...)` contract
- `.../catalog/ServiceDefinition.java` — the `condition` component and `isConditional()`
- `.../catalog/corporate/CorporateEventCatalog.java` — everything reproduced below

## Why it was retired

This was the first of the two selection mechanisms that ADR-019 collapses into
one. It decided whether a conditional catalog service belonged on an event by
keyword-matching the brief. Three faults, in increasing order of seriousness:

1. **It read the wrong text.** `mentionsAny(...)` searched only
   `clarificationQuestions`, `assumptions`, and `audienceProfile` — never
   `scope`, and never the structured `transportAndLogistics`, `accommodation`,
   or `catering` sections that hold the actual answer. So `MENTIONS_TRANSPORT`
   fired on the model's own uncertainty ("will shuttles be needed?") rather than
   on the brief's facts.

2. **A gate can only add, never withhold.** Services with no condition were
   unconditional, so a fully virtual event still received a venue line. The
   floor made every plan converge on the same ~13 workstreams and ~15 services
   regardless of the brief — predictable, and not tailored to the event.

3. **It competed with the estimate.** After ADR-019 slice 1 the estimate selects
   services from the Understanding and records that decision as budget lines
   naming catalog services. Leaving this gate live meant two mechanisms deciding
   the same question from different evidence, free to disagree.

Selection now happens once, at estimate time, from the Understanding
(`docs/product/catalog-driven-budget-and-services.md` §1). Plan generation
groups what the estimate produced; it no longer selects. The safety net against
a missed selection is `ScopeCoverageEvaluator`, which reports populated UOB
sections that produced no service — the inverse of a floor, and it surfaces the
gap to the planner instead of silently adding a generic service.

## Removed code

### `EventPlanningCatalog`

```java
/**
 * External-service workstreams filtered against approved brief evidence.
 */
List<WorkstreamDefinition> resolvedWorkstreams(String subtypeName, CorporateEventNormalization normalization);
```

### `ServiceDefinition`

```java
    /** Null = always included. Non-null = included only when the condition is met against the brief. */
    ServiceCondition condition

    /** Reports whether approved brief evidence is required before this service is generated. */
    public boolean isConditional() {
        return condition != null;
    }
```

### `CorporateEventCatalog`

```java
    /** Applies UOB conditions to services while retaining internal responsibilities. */
    @Override
    public List<WorkstreamDefinition> resolvedWorkstreams(String subtypeName, CorporateEventNormalization normalization) {
        return workstreams(subtypeName).stream()
            .map(workstream -> workstream.withServices(
                workstream.services().stream()
                    .filter(service -> matches(service.condition(), normalization))
                    .toList()
            ))
            .toList();
    }

    private static final Map<String, ServiceCondition> ENTRY_CONDITIONS = Map.of(
        "accommodation",           ServiceCondition.MULTI_DAY,
        "transport-logistics",     ServiceCondition.MENTIONS_TRANSPORT,
        "security",                ServiceCondition.LARGE_AUDIENCE,
        "photography-videography", ServiceCondition.MENTIONS_CONTENT_CAPTURE,
        "speaker-management",      ServiceCondition.MENTIONS_SPEAKERS,
        "sustainability-reporting", ServiceCondition.MENTIONS_SUSTAINABILITY
    );

    private static boolean matches(ServiceCondition condition, CorporateEventNormalization normalization) {
        if (condition == null) return true;
        return switch (condition) {
            case MULTI_DAY -> isMultiDay(normalization);
            case MENTIONS_TRANSPORT -> mentionsTransport(normalization);
            case LARGE_AUDIENCE -> largeAudience(normalization);
            case MENTIONS_CONTENT_CAPTURE -> mentionsContentCapture(normalization);
            case MENTIONS_SPEAKERS -> mentionsSpeakers(normalization);
            case MENTIONS_SUSTAINABILITY -> mentionsSustainability(normalization);
        };
    }

    private static boolean isMultiDay(CorporateEventNormalization n) {
        if (n == null || n.eventIdentity() == null) return false;
        List<String> dates = n.eventIdentity().dates();
        if (dates == null || dates.size() < 2) return false;
        return !dates.get(0).equals(dates.get(dates.size() - 1));
    }

    private static boolean mentionsTransport(CorporateEventNormalization n) {
        return mentionsAny(n, "shuttle", "transfer", "coach", "transport");
    }

    private static boolean largeAudience(CorporateEventNormalization n) {
        if (n == null || n.audience() == null) return false;
        Integer attendance = n.audience().onsitePlanningCount();
        if (attendance != null && attendance > 100) return true;
        return mentionsAny(n, "VIP", "press", "public");
    }

    private static boolean mentionsContentCapture(CorporateEventNormalization n) {
        return mentionsAny(n, "photography", "videography", "content capture", "press", "recap");
    }

    private static boolean mentionsSpeakers(CorporateEventNormalization n) {
        return mentionsAny(n, "keynote", "panellist", "panel", "speaker");
    }

    private static boolean mentionsSustainability(CorporateEventNormalization n) {
        return mentionsAny(n, "ESG", "carbon", "sustainability", "WorldClimate");
    }

    private static boolean mentionsAny(CorporateEventNormalization n, String... terms) {
        if (n == null) return false;
        List<String> haystacks = new ArrayList<>();
        if (n.clarificationQuestions() != null) {
            n.clarificationQuestions().stream()
                .map(CorporateEventNormalization.ClarificationQuestionItem::question)
                .filter(java.util.Objects::nonNull)
                .forEach(haystacks::add);
        }
        if (n.assumptions() != null) {
            n.assumptions().forEach(a -> {
                if (a.assumption() != null) haystacks.add(a.assumption());
                if (a.basis() != null) haystacks.add(a.basis());
            });
        }
        if (n.audience() != null && n.audience().audienceProfile() != null) {
            haystacks.add(n.audience().audienceProfile());
        }
        for (String haystack : haystacks) {
            String lower = haystack.toLowerCase();
            for (String term : terms) {
                if (lower.contains(term.toLowerCase())) return true;
            }
        }
        return false;
    }
```

The six services these conditions gated — `accommodation`,
`transport-logistics`, `security`, `photography-videography`,
`speaker-management`, `sustainability-reporting` — remain in the active catalog
as `CONDITIONAL_ENTRIES`. They are no longer gated: like every other catalog
service they are offered to the estimate, which selects from the Understanding.
The constant keeps its name only because it still identifies the entries shared
across all corporate subtypes rather than belonging to one.
