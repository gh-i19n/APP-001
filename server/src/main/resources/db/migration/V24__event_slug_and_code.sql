-- Add slug (human-readable URL identifier) and event_code (short display code) to events.
-- Both are org-scoped unique. Existing rows get values derived from their name + id.

ALTER TABLE events
ADD COLUMN IF NOT EXISTS slug VARCHAR(150),
ADD COLUMN IF NOT EXISTS event_code VARCHAR(14);

-- Populate slug: lowercase name, strip non-alphanumeric, replace spaces with hyphens,
-- append first 6 chars of UUID to guarantee uniqueness within org.
UPDATE events
SET
    slug = CASE
        WHEN TRIM(
            REGEXP_REPLACE(
                LOWER(TRIM(name)),
                '[^a-z0-9\s]',
                '',
                'g'
            )
        ) = '' THEN 'event-' || LOWER(
            LEFT(REPLACE(id::text, '-', ''), 6)
        )
        ELSE SUBSTRING(
            REGEXP_REPLACE(
                REGEXP_REPLACE(
                    LOWER(TRIM(name)),
                    '[^a-z0-9\s]',
                    '',
                    'g'
                ),
                '\s+',
                '-',
                'g'
            ),
            1,
            80
        ) || '-' || LOWER(
            LEFT(REPLACE(id::text, '-', ''), 6)
        )
    END
WHERE
    slug IS NULL;

-- Populate event_code: first 4 alpha chars of name (uppercased) + '-' + first 4 UUID hex chars.
UPDATE events
SET
    event_code = CASE
        WHEN LENGTH(
            REGEXP_REPLACE(
                UPPER(name),
                '[^A-Z]',
                '',
                'g'
            )
        ) >= 4 THEN SUBSTRING(
            REGEXP_REPLACE(
                UPPER(name),
                '[^A-Z]',
                '',
                'g'
            ),
            1,
            4
        ) || '-' || UPPER(
            LEFT(REPLACE(id::text, '-', ''), 4)
        )
        WHEN LENGTH(
            REGEXP_REPLACE(
                UPPER(name),
                '[^A-Z]',
                '',
                'g'
            )
        ) > 0 THEN RPAD(
            REGEXP_REPLACE(
                UPPER(name),
                '[^A-Z]',
                '',
                'g'
            ),
            4,
            'X'
        ) || '-' || UPPER(
            LEFT(REPLACE(id::text, '-', ''), 4)
        )
        ELSE 'EVNT-' || UPPER(
            LEFT(REPLACE(id::text, '-', ''), 4)
        )
    END
WHERE
    event_code IS NULL;

ALTER TABLE events ALTER COLUMN slug SET NOT NULL;

ALTER TABLE events ALTER COLUMN event_code SET NOT NULL;

-- Org-scoped unique constraints: two orgs can have the same slug/code independently.
ALTER TABLE events
ADD CONSTRAINT events_slug_org_unique UNIQUE (organization_id, slug);

ALTER TABLE events
ADD CONSTRAINT events_event_code_org_unique UNIQUE (organization_id, event_code);