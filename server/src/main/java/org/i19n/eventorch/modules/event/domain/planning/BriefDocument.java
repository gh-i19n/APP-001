package org.i19n.eventorch.modules.event.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.domain.BaseEntity;

import java.util.UUID;

@Entity
@Table(name = "brief_documents")
@Getter
@Setter
@NoArgsConstructor
public class BriefDocument extends BaseEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "raw_text", columnDefinition = "TEXT")
    private String rawText;

    @Column(name = "source", nullable = false, length = 20)
    private String source;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;
}
