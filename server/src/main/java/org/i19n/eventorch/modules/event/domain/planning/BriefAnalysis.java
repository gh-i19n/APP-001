package org.i19n.eventorch.modules.event.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.domain.BaseEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "brief_analyses")
@Getter
@Setter
@NoArgsConstructor
public class BriefAnalysis extends BaseEntity {

    @Column(name = "document_id", nullable = false)
    private UUID documentId;

    @Column(name = "pipeline_version", nullable = false, length = 20)
    private String pipelineVersion = "v1";

    @Column(name = "status", nullable = false, length = 20)
    private String status = "PENDING";

    @Column(name = "classification_json", columnDefinition = "TEXT")
    private String classificationJson;

    @Column(name = "normalization_json", columnDefinition = "TEXT")
    private String normalizationJson;

    @Column(name = "assumptions_json", columnDefinition = "TEXT")
    private String assumptionsJson;

    @Column(name = "missing_fields_json", columnDefinition = "TEXT")
    private String missingFieldsJson;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "completed_at")
    private Instant completedAt;
}
