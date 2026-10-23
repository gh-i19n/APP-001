package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDecision;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.DirectBookingStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDecisionStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageHealth;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Derives package condition from its recorded package-level condition and
 * current service, task, deliverable, and decision exceptions. It never moves
 * the package lifecycle or treats normal, future work as a problem.
 */
public final class PackageConditionEvaluator {

    private static final DateTimeFormatter DATE_FORMAT =
        DateTimeFormatter.ofPattern("d MMM uuuu", Locale.ENGLISH);

    private PackageConditionEvaluator() {}

    public static Assessment evaluate(
        DeliveryPackage deliveryPackage,
        List<ServiceEngagement> engagements,
        List<PackageDeliverable> deliverables,
        List<Task> tasks,
        List<PackageDecision> decisions,
        LocalDate today
    ) {
        List<Signal> signals = new ArrayList<>();
        PackageHealth effectiveHealth = deliveryPackage.getHealth();

        for (ServiceEngagement service : safe(engagements)) {
            if (service.getLifecycleStatus() == ServiceEngagementStatus.CANCELLED) continue;
            if (service.getDirectBookingStatus() == DirectBookingStatus.REJECTED
                && !hasConfirmedArrangement(service.getLifecycleStatus())) {
                add(signals, "SERVICE", service.getId(), service.getName(),
                    nonBlank(service.getDirectBookingDecisionReason(),
                        "The proposed direct booking was rejected. Confirm another supplier arrangement."),
                    "delivery", PackageHealth.AT_RISK);
            } else if (isPast(service.getTargetDeliveryDate(), today)
                && !hasConfirmedArrangement(service.getLifecycleStatus())) {
                add(signals, "SERVICE", service.getId(), service.getName(),
                    "Supplier terms were not confirmed by the service due date "
                        + format(service.getTargetDeliveryDate()) + ".",
                    "delivery", PackageHealth.AT_RISK);
            }
        }

        for (PackageDeliverable deliverable : safe(deliverables)) {
            boolean terminal = deliverable.getStatus() == PackageDeliverableStatus.ACCEPTED
                || deliverable.getStatus() == PackageDeliverableStatus.WAIVED;
            if (terminal) continue;
            if (deliverable.getStatus() == PackageDeliverableStatus.CHANGES_REQUIRED) {
                String dueText = isPast(deliverable.getDueDate(), today)
                    ? " It was due " + format(deliverable.getDueDate()) + "."
                    : "";
                add(signals, "DELIVERABLE", deliverable.getId(), deliverable.getName(),
                    "Changes were requested for this output." + dueText,
                    "outputs", PackageHealth.AT_RISK);
            } else if (isPast(deliverable.getDueDate(), today)) {
                add(signals, "DELIVERABLE", deliverable.getId(), deliverable.getName(),
                    "This output was due " + format(deliverable.getDueDate())
                        + " and has not been accepted.",
                    "outputs", PackageHealth.AT_RISK);
            }
        }

        for (Task task : safe(tasks)) {
            if ("DONE".equalsIgnoreCase(task.getStatus())
                || "CANCELLED".equalsIgnoreCase(task.getStatus())) continue;
            if ("BLOCKED".equalsIgnoreCase(task.getStatus())) {
                add(signals, "TASK", task.getId(), task.getTitle(),
                    nonBlank(task.getBlockedReason(), "This task is blocked."),
                    "outputs", PackageHealth.BLOCKED);
            } else if (isPast(task.getDueDate(), today)) {
                add(signals, "TASK", task.getId(), task.getTitle(),
                    "This task was due " + format(task.getDueDate())
                        + " and is still open.",
                    "outputs", PackageHealth.AT_RISK);
            }
        }

        for (PackageDecision decision : safe(decisions)) {
            if (decision.getStatus() == PackageDecisionStatus.OPEN
                && isPast(decision.getDueDate(), today)) {
                add(signals, "DECISION", decision.getId(), decision.getTitle(),
                    "This decision was due " + format(decision.getDueDate())
                        + " and is still open.",
                    "decisions", PackageHealth.AT_RISK);
            }
        }

        for (Signal signal : signals) {
            if (severity(signal.severity()) > severity(effectiveHealth)) {
                effectiveHealth = signal.severity();
            }
        }
        signals.sort(Comparator
            .comparingInt((Signal signal) -> severity(signal.severity())).reversed()
            .thenComparing(Signal::title, String.CASE_INSENSITIVE_ORDER));
        return new Assessment(effectiveHealth, signals);
    }

    public static boolean hasConfirmedArrangement(ServiceEngagementStatus status) {
        return status == ServiceEngagementStatus.CONTRACTED
            || status == ServiceEngagementStatus.IN_DELIVERY
            || status == ServiceEngagementStatus.DELIVERED
            || status == ServiceEngagementStatus.ACCEPTED
            || status == ServiceEngagementStatus.CLOSED;
    }

    private static boolean isPast(LocalDate date, LocalDate today) {
        return date != null && today != null && date.isBefore(today);
    }

    private static String format(LocalDate date) {
        return date == null ? "the due date" : DATE_FORMAT.format(date);
    }

    private static String nonBlank(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }

    private static void add(
        List<Signal> signals,
        String sourceType,
        UUID sourceId,
        String title,
        String detail,
        String tab,
        PackageHealth severity
    ) {
        signals.add(new Signal(sourceType, sourceId, title, detail, tab, severity));
    }

    private static int severity(PackageHealth health) {
        return switch (health) {
            case ON_TRACK -> 0;
            case AT_RISK -> 1;
            case BLOCKED -> 2;
        };
    }

    private static <T> List<T> safe(List<T> values) {
        return values == null ? List.of() : values;
    }

    public record Signal(
        String sourceType,
        UUID sourceId,
        String title,
        String detail,
        String tab,
        PackageHealth severity
    ) {}

    public record Assessment(PackageHealth health, List<Signal> signals) {
        public Assessment {
            signals = List.copyOf(signals);
        }

        /** A compact reason string for risk analysis and operational logs. */
        public String summary(DeliveryPackage deliveryPackage) {
            List<String> reasons = new ArrayList<>();
            if (deliveryPackage.getHealth() != PackageHealth.ON_TRACK
                && deliveryPackage.getHealthReason() != null
                && !deliveryPackage.getHealthReason().isBlank()) {
                reasons.add(deliveryPackage.getHealthReason().trim());
            }
            signals.stream()
                .map(signal -> signal.title() + ": " + signal.detail())
                .forEach(reasons::add);
            return String.join(" ", reasons);
        }
    }
}
