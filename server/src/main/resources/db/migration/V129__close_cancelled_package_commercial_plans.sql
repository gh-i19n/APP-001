-- Reconcile packages cancelled before commercial closeout became part of the
-- cancellation command. Planned capacity is released, while append-only
-- reversals preserve the estimates and quotes planners originally approved.

UPDATE eventorch.package_allocations allocation
SET active = FALSE,
    version = allocation.version + 1,
    updated_at = CURRENT_TIMESTAMP
FROM eventorch.delivery_packages package
WHERE allocation.delivery_package_id = package.id
  AND package.lifecycle_status = 'CANCELLED'
  AND allocation.active = TRUE;

INSERT INTO eventorch.commercial_ledger_entries (
    id,
    commercial_budget_id,
    delivery_package_id,
    package_allocation_id,
    service_engagement_id,
    parent_entry_id,
    supersedes_entry_id,
    entry_type,
    status,
    amount,
    currency,
    reference,
    description,
    effective_date,
    created_by,
    approved_by,
    approved_at,
    created_at,
    updated_at
)
SELECT
    gen_random_uuid(),
    original.commercial_budget_id,
    original.delivery_package_id,
    original.package_allocation_id,
    original.service_engagement_id,
    original.id,
    original.id,
    original.entry_type,
    'REVERSED',
    original.amount,
    original.currency,
    original.reference,
    'Closed during migration because the delivery package was already cancelled.',
    CURRENT_DATE,
    original.created_by,
    original.created_by,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM eventorch.commercial_ledger_entries original
JOIN eventorch.delivery_packages package
  ON package.id = original.delivery_package_id
WHERE package.lifecycle_status = 'CANCELLED'
  AND original.entry_type IN ('PACKAGE_ESTIMATE', 'SUPPLIER_QUOTE')
  AND original.status IN ('APPROVED', 'POSTED')
  AND NOT EXISTS (
      SELECT 1
      FROM eventorch.commercial_ledger_entries replacement
      WHERE replacement.supersedes_entry_id = original.id
        AND replacement.status IN ('APPROVED', 'POSTED', 'REVERSED')
  );
