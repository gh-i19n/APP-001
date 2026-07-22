-- ============================================================================
-- V8__spring_modulith_event_publication.sql
-- Spring Modulith durable event-publication registry.
-- Required by spring-modulith-events-jpa: every ApplicationEventPublisher
-- emission is persisted here so listeners get at-least-once delivery across
-- restarts. Schema mirrors META-INF/spring-modulith/event-publication-postgresql.sql
-- from spring-modulith-events-jpa 2.0.6.
-- ============================================================================

CREATE TABLE eventorch.event_publication (
    id                     UUID         NOT NULL,
    listener_id            TEXT         NOT NULL,
    event_type             TEXT         NOT NULL,
    serialized_event       TEXT         NOT NULL,
    publication_date       TIMESTAMPTZ  NOT NULL,
    completion_date        TIMESTAMPTZ,
    completion_attempts    INTEGER      NOT NULL DEFAULT 0,
    last_resubmission_date TIMESTAMPTZ,
    status                 VARCHAR(30)  NOT NULL,
    PRIMARY KEY (id)
);

CREATE INDEX event_publication_by_completion_date_idx
    ON eventorch.event_publication (completion_date);

CREATE INDEX event_publication_by_listener_id_idx
    ON eventorch.event_publication (listener_id);
