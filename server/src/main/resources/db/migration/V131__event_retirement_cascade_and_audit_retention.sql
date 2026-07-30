-- Retire operational event data through database-enforced cascades while
-- preserving the minimum evidence that an event was intentionally deleted.

CREATE TABLE IF NOT EXISTS eventorch.event_deletion_audits (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL,
    event_id UUID NOT NULL,
    event_name VARCHAR(255) NOT NULL,
    event_status VARCHAR(30) NOT NULL,
    deleted_by UUID,
    deleted_at TIMESTAMPTZ NOT NULL,
    reason VARCHAR(500) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_event_deletion_audits_org_date
    ON eventorch.event_deletion_audits(organization_id, deleted_at DESC);

-- Keep append-only audit evidence after its event is purged when that legacy
-- table exists in the installed schema.
DO $$
DECLARE constraint_name text;
BEGIN
    IF to_regclass('eventorch.audit_records') IS NULL THEN
        RETURN;
    END IF;
    SELECT con.conname INTO constraint_name
    FROM pg_constraint con
    JOIN pg_class child ON child.oid = con.conrelid
    JOIN pg_class parent ON parent.oid = con.confrelid
    WHERE child.relnamespace = 'eventorch'::regnamespace
      AND child.relname = 'audit_records'
      AND parent.relname = 'events'
      AND con.contype = 'f'
    LIMIT 1;
    IF constraint_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE eventorch.audit_records DROP CONSTRAINT %I', constraint_name);
    END IF;
    EXECUTE 'ALTER TABLE eventorch.audit_records ALTER COLUMN event_id DROP NOT NULL';
    EXECUTE 'ALTER TABLE eventorch.audit_records ADD CONSTRAINT audit_records_event_id_fkey '
        || 'FOREIGN KEY (event_id) REFERENCES eventorch.events(id) ON DELETE SET NULL';
END $$;

-- Repair older event_id columns that were created without a foreign key. Any
-- existing orphan is operational data with no surviving event owner, so it is
-- removed during the one-time repair before the constraint is added.
DO $$
DECLARE
    item record;
    constraint_name text;
BEGIN
    FOR item IN
        SELECT DISTINCT table_name
        FROM information_schema.columns
        WHERE table_schema = 'eventorch'
          AND column_name = 'event_id'
          AND table_name NOT IN ('events', 'audit_records', 'authorization_audits', 'event_deletion_audits')
    LOOP
        SELECT con.conname INTO constraint_name
        FROM pg_constraint con
        JOIN pg_class child ON child.oid = con.conrelid
        JOIN pg_class parent ON parent.oid = con.confrelid
        JOIN pg_attribute attr ON attr.attrelid = child.oid AND attr.attnum = ANY(con.conkey)
        WHERE child.relnamespace = 'eventorch'::regnamespace
          AND child.relname = item.table_name
          AND parent.relname = 'events'
          AND attr.attname = 'event_id'
          AND con.contype = 'f'
        LIMIT 1;

        IF constraint_name IS NOT NULL THEN
            -- Normalize older event foreign keys that blocked deletion.
            EXECUTE format('ALTER TABLE eventorch.%I DROP CONSTRAINT %I',
                item.table_name, constraint_name);
        ELSE
            EXECUTE format(
                'DELETE FROM eventorch.%I child WHERE NOT EXISTS '
                '(SELECT 1 FROM eventorch.events parent WHERE parent.id = child.event_id)',
                item.table_name);
        END IF;
        EXECUTE format(
            'ALTER TABLE eventorch.%I ADD CONSTRAINT %I '
            'FOREIGN KEY (event_id) REFERENCES eventorch.events(id) ON DELETE CASCADE',
            item.table_name, left(item.table_name || '_event_id_fkey', 63));
    END LOOP;
END $$;
