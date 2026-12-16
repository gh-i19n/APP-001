package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

@Component
@Slf4j
public class BudgetHandler implements ResolutionHandler {

    @Override
    public boolean supports(PlanningIssue issue) {
        if ("budget.total".equals(issue.getFieldPath())) return true;
        if ("planningBudget".equals(issue.getFieldPath())) return true;
        if (issue.getResolutionItemType() == null) return false;
        if (issue.getResolutionItemType() ==
            org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType.BUDGET_DECISION)
            return true;
        String question = issue.getQuestion() != null ? issue.getQuestion().toLowerCase() : "";
        return question.contains("budget") || question.contains("cost")
            || question.contains("planning budget") || question.contains("funding");
    }

    @Override
    public ResolutionExecutionResult resolve(Event event, PlanningIssue issue, ResolutionAnswer answer) {
        try {
            BigDecimal budget = coerceBigDecimal(answer.value());
            if (budget != null && budget.compareTo(BigDecimal.ZERO) > 0) {
                event.setPlanningBudget(budget);
                return new ResolutionExecutionResult(
                    List.of("planningBudget"),
                    List.of("allServices"),
                    List.of("planningSnapshot", "budgetSummary"),
                    List.of()
                );
            }
        } catch (Exception e) {
            log.warn("Failed to apply budget from resolution ({}).", e.getClass().getSimpleName());
        }
        return new ResolutionExecutionResult(List.of(), List.of(), List.of(), List.of());
    }

    private BigDecimal coerceBigDecimal(Object value) {
        if (value instanceof BigDecimal bd) return bd;
        if (value instanceof Number n) return new BigDecimal(n.toString());
        if (value instanceof String s) {
            try { return new BigDecimal(s.trim()); } catch (NumberFormatException e) {}
        }
        return null;
    }
}
