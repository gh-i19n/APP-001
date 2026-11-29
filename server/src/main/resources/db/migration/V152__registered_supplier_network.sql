CREATE TABLE eventorch.supplier_profiles (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL UNIQUE REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    business_name VARCHAR(255) NOT NULL,
    category VARCHAR(40) NOT NULL,
    location VARCHAR(200) NOT NULL,
    contact_email VARCHAR(320) NOT NULL,
    contact_phone VARCHAR(30) NOT NULL,
    website VARCHAR(500),
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_supplier_profiles_category_name
    ON eventorch.supplier_profiles(category, business_name);

ALTER TABLE eventorch.providers
    ADD COLUMN supplier_organization_id UUID REFERENCES eventorch.organizations(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX uq_provider_registered_supplier_per_planner
    ON eventorch.providers(organization_id, supplier_organization_id)
    WHERE supplier_organization_id IS NOT NULL;

ALTER TABLE eventorch.rfp_candidates
    ADD COLUMN supplier_organization_id UUID REFERENCES eventorch.organizations(id) ON DELETE SET NULL;

CREATE INDEX idx_rfp_candidates_supplier_inbox
    ON eventorch.rfp_candidates(supplier_organization_id, invited_at DESC)
    WHERE supplier_organization_id IS NOT NULL;
