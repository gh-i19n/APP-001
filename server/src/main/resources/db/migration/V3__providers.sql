-- ============================================================================
-- V3__providers.sql
-- Provider directory — vendors who render services for events
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE eventorch.providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    organization_id UUID NOT NULL REFERENCES eventorch.organizations (id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(40) NOT NULL DEFAULT 'OTHER' CHECK (
        category IN (
            'CATERING',
            'AUDIO_VISUAL',
            'SECURITY',
            'DECORATION',
            'PHOTOGRAPHY',
            'VIDEOGRAPHY',
            'TRANSPORTATION',
            'VENUE',
            'ENTERTAINMENT',
            'STAFFING',
            'PRINTING',
            'MARKETING',
            'TECHNOLOGY',
            'LOGISTICS',
            'OTHER'
        )
    ),
    event_types TEXT,
    location VARCHAR(200) NOT NULL,
    contact_email VARCHAR(320),
    contact_phone VARCHAR(30),
    description TEXT,
    website VARCHAR(500),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    rating INT CHECK (
        rating IS NULL
        OR (
            rating >= 1
            AND rating <= 5
        )
    ),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_providers_org ON eventorch.providers (organization_id);

CREATE INDEX idx_providers_category ON eventorch.providers (organization_id, category);

CREATE INDEX idx_providers_location ON eventorch.providers (organization_id, location);

CREATE INDEX idx_providers_name_trgm ON eventorch.providers USING gin (name gin_trgm_ops);

CREATE INDEX idx_providers_active ON eventorch.providers (organization_id, is_active);