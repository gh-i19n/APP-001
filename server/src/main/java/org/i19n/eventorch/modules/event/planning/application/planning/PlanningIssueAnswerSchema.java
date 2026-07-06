package org.i19n.eventorch.modules.event.planning.application.planning;

import java.util.List;
import java.util.Map;

public record PlanningIssueAnswerSchema(
    int version,
    Field field
) {
    public record Field(
        String key,
        String label,
        ValueType valueType,
        Control control,
        boolean required,
        String placeholder,
        List<Option> options,
        Map<String, Object> constraints
    ) {}

    public record Option(
        Object value,
        String label
    ) {}

    public enum ValueType {
        BOOLEAN,
        INTEGER,
        MONEY,
        DATE,
        EMAIL,
        PHONE,
        URL,
        TEXT,
        LONG_TEXT,
        SINGLE_SELECT,
        MULTI_SELECT
    }

    public enum Control {
        RADIO_GROUP,
        SELECT,
        MULTI_SELECT,
        NUMBER_INPUT,
        CURRENCY_INPUT,
        DATE_INPUT,
        EMAIL_INPUT,
        PHONE_INPUT,
        URL_INPUT,
        TEXT_INPUT,
        TEXTAREA
    }
}
