package org.i19n.eventorch.shared.dto;

import org.springframework.data.domain.Sort;

import java.util.Set;

/**
 * Parses an "{property},{asc|desc}" sort hint coming from query parameters into a {@link Sort}.
 * Unknown or omitted properties fall back to {@code fallbackField}.
 * Direction defaults to DESC unless explicitly "asc".
 */
public final class SortParser {

    private SortParser() {}

    public static Sort parse(String sort, Set<String> allowedFields, String fallbackField) {
        if (sort == null || sort.isBlank()) {
            return Sort.by(Sort.Direction.DESC, fallbackField);
        }
        String[] parts = sort.split(",");
        String property = parts[0].trim();
        Sort.Direction direction = parts.length > 1 && "asc".equalsIgnoreCase(parts[1].trim())
            ? Sort.Direction.ASC
            : Sort.Direction.DESC;

        if (allowedFields.contains(property)) {
            return Sort.by(direction, property);
        }
        return Sort.by(direction, fallbackField);
    }
}
