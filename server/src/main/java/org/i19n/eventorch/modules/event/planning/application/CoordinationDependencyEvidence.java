package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** Resolves model references against the supplied endpoint, never against another package's text. */
final class CoordinationDependencyEvidence {
    private CoordinationDependencyEvidence() {}

    record Resolution(CorporateEventAIPort.DependencyHandoffEvidence handoff,
                      boolean blocking, boolean downgraded) {}
    private record Sources(Map<String, String> values, Set<String> readinessIds) {}
    private record Passage(String text, boolean readinessOnly) {}

    static Resolution resolve(CorporateEventAIPort.CoordinationDependencySuggestion item, String kind,
        List<CorporateEventAIPort.DependencyPackageCandidate> packages,
        List<CorporateEventAIPort.DependencyServiceCandidate> services, boolean requestedBlocking) {
        var h = item.handoff();
        String proposedScope = h == null ? "" : safe(h.scope()).toUpperCase(java.util.Locale.ROOT);
        if (h == null || !Set.of("HANDOFF", "PACKAGE_SEQUENCE").contains(proposedScope)
            || !bounded(h.prerequisite(), 1000) || !bounded(h.waitingWork(), 1000)) return null;
        Sources before;
        Sources after;
        boolean sequenceDatesValid = true;
        if ("PACKAGE".equals(kind)) {
            var from = packages.stream().filter(p -> p.id().equals(item.predecessorId())).findFirst().orElseThrow();
            var to = packages.stream().filter(p -> p.id().equals(item.successorId())).findFirst().orElseThrow();
            before = packageSources(from); after = packageSources(to);
            sequenceDatesValid = from.targetEndDate() != null && to.targetStartDate() != null
                && from.targetEndDate().compareTo(to.targetStartDate()) < 0;
        } else {
            if (!"HANDOFF".equals(proposedScope)) return null;
            var from = services.stream().filter(p -> p.id().equals(item.predecessorId())).findFirst().orElseThrow();
            var to = services.stream().filter(p -> p.id().equals(item.successorId())).findFirst().orElseThrow();
            before = serviceSources(from); after = serviceSources(to);
        }
        Passage predecessor = resolvePassage(before, h.predecessorSourceIds(), h.predecessorEvidence());
        Passage successor = resolvePassage(after, h.successorSourceIds(), h.successorEvidence());
        if (predecessor == null || successor == null) return null;
        boolean explicit = "EXPLICIT".equalsIgnoreCase(safe(h.evidenceBasis()));
        boolean blocking = requestedBlocking && explicit && "HIGH".equalsIgnoreCase(safe(item.confidence()))
            && predecessor.readinessOnly() && successor.readinessOnly();
        String scope = proposedScope;
        if ("PACKAGE_SEQUENCE".equals(scope) && (!blocking || !sequenceDatesValid)) {
            scope = "HANDOFF";
            blocking = false;
            explicit = false;
        }
        return new Resolution(new CorporateEventAIPort.DependencyHandoffEvidence(scope,
            h.prerequisite().strip(), h.waitingWork().strip(), predecessor.text(), successor.text(),
            h.predecessorSourceIds(), h.successorSourceIds(), explicit ? "EXPLICIT" : "INFERRED"),
            blocking, requestedBlocking && !blocking);
    }

    private static Sources packageSources(CorporateEventAIPort.DependencyPackageCandidate item) {
        Map<String, String> values = new LinkedHashMap<>();
        put(values, "SCOPE", item.scope()); put(values, "OUTCOME", item.outcome());
        return sources(values, item.readinessOutputs());
    }

    private static Sources serviceSources(CorporateEventAIPort.DependencyServiceCandidate item) {
        Map<String, String> values = new LinkedHashMap<>();
        put(values, "DESCRIPTION", item.description()); put(values, "COMPLETION_CHECK", item.completionCheck());
        var sources = sources(values, item.readinessOutputs());
        var readiness = new java.util.HashSet<>(sources.readinessIds());
        if (values.containsKey("COMPLETION_CHECK")) readiness.add("COMPLETION_CHECK");
        return new Sources(values, readiness);
    }

    private static Sources sources(Map<String, String> values, List<CorporateEventAIPort.DependencyReadinessOutput> outputs) {
        Set<String> readiness = new java.util.HashSet<>();
        for (var output : outputs == null ? List.<CorporateEventAIPort.DependencyReadinessOutput>of() : outputs) {
            String text = java.util.stream.Stream.of(output.name(), output.description(), output.acceptanceCriteria())
                .filter(value -> value != null && !value.isBlank()).collect(Collectors.joining(" "));
            put(values, output.id(), text);
            if (values.containsKey(output.id())) readiness.add(output.id());
        }
        return new Sources(values, readiness);
    }

    private static Passage resolvePassage(Sources sources, List<String> references, String legacyQuote) {
        if (references != null && !references.isEmpty()) {
            if (references.size() > 3 || references.stream().anyMatch(java.util.Objects::isNull)) return null;
            var canonical = references.stream().map(String::strip).map(id -> {
                String field = id.toUpperCase(java.util.Locale.ROOT);
                return Set.of("SCOPE", "OUTCOME", "DESCRIPTION", "COMPLETION_CHECK").contains(field)
                    ? field : id.toLowerCase(java.util.Locale.ROOT);
            }).distinct().toList();
            if (canonical.stream().anyMatch(id -> !sources.values().containsKey(id))) return null;
            String text = canonical.stream().map(sources.values()::get).collect(Collectors.joining("\n"));
            return new Passage(text.length() <= 2000 ? text : text.substring(0, 2000),
                canonical.stream().allMatch(sources.readinessIds()::contains));
        }
        // Compatibility with providers/drafts that still supply a quote. Literal punctuation is not identity.
        if (!bounded(legacyQuote, 2000) || legacyQuote.strip().length() < 12) return null;
        String normalized = normalize(legacyQuote);
        var matched = sources.values().entrySet().stream().filter(entry -> normalize(entry.getValue()).contains(normalized)).findFirst();
        return matched.map(entry -> new Passage(legacyQuote.strip(), sources.readinessIds().contains(entry.getKey()))).orElse(null);
    }

    private static void put(Map<String, String> values, String id, String value) {
        if (id != null && value != null && !value.isBlank()) values.put(id, value.strip());
    }
    private static String normalize(String value) {
        return value.toLowerCase(java.util.Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").strip();
    }
    private static boolean bounded(String value, int max) { return value != null && !value.isBlank() && value.length() <= max; }
    private static String safe(String value) { return value == null ? "" : value.strip(); }
}
