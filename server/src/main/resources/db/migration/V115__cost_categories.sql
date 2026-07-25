-- Chart of accounts for event cost.
--
-- Replaces the hardcoded EventCapability enum as the reporting dimension above
-- control accounts (workstreams). A chart of accounts is configurable per
-- organization in every real finance system, so this is a table rather than a
-- Java enum: correcting or extending the default set must not require a code
-- change and a migration each time.
--
-- organization_id NULL marks a system-seeded default every tenant sees. A row
-- with an organization_id is that tenant's own addition. Seeded codes match the
-- EventCapability constants exactly so existing budget_lines.capability_type
-- values backfill one-to-one, with no ambiguity to guess at.
CREATE TABLE eventorch.cost_categories (
    id              UUID         NOT NULL PRIMARY KEY,
    organization_id UUID         REFERENCES eventorch.organizations (id) ON DELETE CASCADE,
    code            VARCHAR(60)  NOT NULL,
    display_name    VARCHAR(120) NOT NULL,
    description     TEXT,
    sort_order      INT          NOT NULL DEFAULT 0,
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    version         BIGINT       NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ  NOT NULL,
    updated_at      TIMESTAMPTZ  NOT NULL
);

-- Two partial indexes rather than one composite unique: NULL never equals NULL
-- in SQL, so a plain UNIQUE (organization_id, code) would happily allow the same
-- system code to be seeded twice.
CREATE UNIQUE INDEX uq_cost_categories_system_code
    ON eventorch.cost_categories (code)
    WHERE organization_id IS NULL;

CREATE UNIQUE INDEX uq_cost_categories_org_code
    ON eventorch.cost_categories (organization_id, code)
    WHERE organization_id IS NOT NULL;

CREATE INDEX idx_cost_categories_organization_id
    ON eventorch.cost_categories (organization_id);

-- Fixed ids so the same system category carries the same primary key in every
-- environment. Anything that later references a category by id (a workstream's
-- control account, a report) stays portable across dev, CI and production.
INSERT INTO eventorch.cost_categories
    (id, organization_id, code, display_name, description, sort_order, active, created_at, updated_at)
VALUES
    ('c05fca10-0000-4000-a000-000000000001', NULL, 'EVENT_DEFINITION', 'Event definition',
     'Governance, decision rights, and the cost of defining the event itself.', 10, TRUE, NOW(), NOW()),
    ('c05fca10-0000-4000-a000-000000000002', NULL, 'PROGRAMME_AND_EXPERIENCE', 'Programme & experience',
     'Programme, content, speakers, and the delegate experience.', 20, TRUE, NOW(), NOW()),
    ('c05fca10-0000-4000-a000-000000000003', NULL, 'VENUE_AND_PRODUCTION', 'Venue & production',
     'Venue, site operations, staging, audio-visual, and event technology.', 30, TRUE, NOW(), NOW()),
    ('c05fca10-0000-4000-a000-000000000004', NULL, 'GUEST_MANAGEMENT', 'Guest management',
     'Registration, delegate data, arrivals, accessibility, and access control.', 40, TRUE, NOW(), NOW()),
    ('c05fca10-0000-4000-a000-000000000005', NULL, 'HOSPITALITY_AND_TRAVEL', 'Hospitality & travel',
     'Catering, hospitality, accommodation, travel, and ground transport.', 50, TRUE, NOW(), NOW()),
    ('c05fca10-0000-4000-a000-000000000006', NULL, 'MARKETING_AND_COMMS', 'Marketing & comms',
     'Campaigns, PR, media, branding, print, and signage.', 60, TRUE, NOW(), NOW()),
    ('c05fca10-0000-4000-a000-000000000007', NULL, 'COMMERCIAL_AND_PROCUREMENT', 'Commercial & procurement',
     'Procurement, contracting, and supplier commercial management.', 70, TRUE, NOW(), NOW()),
    ('c05fca10-0000-4000-a000-000000000008', NULL, 'RISK_AND_COMPLIANCE', 'Risk & compliance',
     'Safety, insurance, legal compliance, security, and sustainability.', 80, TRUE, NOW(), NOW()),
    ('c05fca10-0000-4000-a000-000000000009', NULL, 'TEAM_AND_DELIVERY', 'Team & delivery',
     'Crew, staffing, and the cost of delivering the event on the ground.', 90, TRUE, NOW(), NOW());
