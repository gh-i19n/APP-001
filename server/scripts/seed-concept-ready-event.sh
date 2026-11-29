#!/usr/bin/env bash
#
# Create a real Eventorch demo event by walking the same lifecycle path the app
# expects:
#   1. Bootstrap the local demo planning team.
#   2. Create the event through the HTTP API, so EventService also creates the
#      CorporateEventPlan and lead-planner team row.
#   3. Seed deterministic Concept facts directly, avoiding flaky live AI calls.
#   4. Ensure the registered supplier directory has at least ten suppliers in
#      every supported category.
#   5. Use the real guardrail, internal-review, client-approval, stage, budget,
#      Coordination, package-task, and procurement endpoints to prepare and
#      submit and approve ten useful package plans before the event.
#
# Usage:
#   ./server/scripts/seed-concept-ready-event.sh
#   ./server/scripts/seed-concept-ready-event.sh "Northwind Summit Demo"
#
# Requires the local API and Postgres to be running. The script does not flush
# the database. It creates a new event unless SEED_EVENT_ID is set, and fills
# supplier categories to at least ten registered profiles each. Package plans
# are submitted by their leads and approved by the Lead Planner. RFPs remain
# in draft; no supplier invitations are sent.
#
# All seeded planning-team accounts are forced back to password 0000000000 on
# every run. These are local lifecycle-demo identities, not production users:
#   kinxly@gmail.com
#   binaryart1.0@gmail.com

set -euo pipefail

if [[ "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
    cat <<'USAGE'
Usage: ./server/scripts/seed-concept-ready-event.sh [event-name]

Creates a local demo event from Concept through Coordination, submits and
approves its ten package plans as Lead Planner, ensures at least ten registered
suppliers in each category, and prepares one unissued draft RFP. It never
flushes the database or removes unrelated data. Each run creates a new event
unless SEED_EVENT_ID is set. Requires the local backend and Postgres, plus
curl, jq, and Docker or psql on PATH.

Optional environment variables: API_BASE, DB_USER, DB_NAME, DB_CONTAINER,
COMPOSE_PROJECT_NAME, OWNER_EMAIL,
REVIEWER_EMAIL, CLIENT_APPROVER_EMAIL, DEFAULT_PASSWORD, SUPPLIER_PASSWORD.
CLIENT_APPROVER_EMAIL defaults to a reserved example.com address.
SEED_EVENT_ID may be set to finish an earlier incomplete seed event.
USAGE
    exit 0
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
FOUNDATION_SQL="${SCRIPT_DIR}/seed-real-lifecycle-event-foundation.sql"
ESTIMATE_SQL="${SCRIPT_DIR}/seed-real-lifecycle-budget-estimate.sql"

API_BASE="${API_BASE:-http://localhost:8080}"
DB_USER="${DB_USER:-eventorch}"
DB_NAME="${DB_NAME:-eventorch}"
DB_CONTAINER="${DB_CONTAINER:-}"
# Matches the explicit project name in compose.yml, regardless of checkout folder.
COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-eventorch}"
OWNER_EMAIL="${OWNER_EMAIL:-kinxly@gmail.com}"
REVIEWER_EMAIL="${REVIEWER_EMAIL:-binaryart1.0@gmail.com}"
CLIENT_APPROVER_EMAIL="${CLIENT_APPROVER_EMAIL:-seed.client.approver@example.com}"
DEFAULT_PASSWORD="${DEFAULT_PASSWORD:-0000000000}"
SUPPLIER_PASSWORD="${SUPPLIER_PASSWORD:-0000000000}"
EVENT_NAME="${1:-Northwind Global Leadership Summit 2027}"
SEED_EVENT_ID="${SEED_EVENT_ID:-}"
SEED_STEP="preflight"
trap 'echo "error: seed stopped during ${SEED_STEP}${EVENT_ID:+ for event ${EVENT_ID}}; the event is incomplete." >&2' ERR
TASKS_SEEDED=0
PACKAGES_SUBMITTED_FOR_REVIEW=0
PACKAGES_APPROVED_FOR_PLAN=0
SEEDED_PACKAGE_IDS=()
AUDIO_VISUAL_PACKAGE_ID=""
AUDIO_VISUAL_ENGAGEMENT_ID=""

SUPPLIER_CATEGORIES=(
    CATERING AUDIO_VISUAL SECURITY DECORATION PHOTOGRAPHY VIDEOGRAPHY
    TRANSPORTATION VENUE ENTERTAINMENT STAFFING PRINTING MARKETING
    TECHNOLOGY LOGISTICS OTHER
)

SUPPLIER_CATEGORY_LABELS=(
    "Catering" "Audio Visual" "Security" "Decoration" "Photography"
    "Videography" "Transportation" "Venue" "Entertainment" "Staffing"
    "Printing" "Marketing" "Technology" "Logistics" "Event Support"
)

SUPPLIER_CATEGORY_DESCRIPTIONS=(
    "Corporate menus, dietary accommodation, service staffing, and event-day catering delivery."
    "Plenary sound, lighting, staging, screens, interpretation, streaming, and show control."
    "Venue access control, crowd safety, credential checks, incident response, and event security planning."
    "Event styling, floral design, room dressing, furniture layout, and installation."
    "Event photography, speaker portraits, award moments, and edited image delivery."
    "Event filming, interviews, live-recording, editing, and post-event highlight production."
    "Guest shuttles, event transport coordination, airport transfers, and accessible vehicles."
    "Conference and event spaces with venue operations, access planning, and technical coordination."
    "Live performers, hosts, music, audience participation, and show entertainment."
    "Front-of-house, registration, hospitality, stewarding, and event-day crew."
    "Event signage, programmes, badges, wayfinding, branded materials, and print production."
    "Event campaigns, audience communications, creative production, and attendee engagement."
    "Registration systems, event platforms, connectivity, audience tools, and technical support."
    "Event freight, equipment movement, load-in coordination, storage, and on-site logistics."
    "General event support, coordination, and specialist services for planning teams."
)

# These functional titles make the seeded team realistic while eventRole below
# remains the application's stable authorization vocabulary.
PLANNER_EMAILS=(
    "${OWNER_EMAIL}"
    "${REVIEWER_EMAIL}"
    "event.coordinator@example.com"
    "project.manager@example.com"
    "operations.manager@example.com"
    "production.manager@example.com"
    "technical.director@example.com"
    "logistics.lead@example.com"
    "budget.manager@example.com"
    "vendor.manager@example.com"
    "creative.director@example.com"
    "marketing.comms@example.com"
    "content.programme@example.com"
    "guest.services@example.com"
    "sponsorship.manager@example.com"
    "event.technologist@example.com"
    "staffing.coordinator@example.com"
    "risk.security@example.com"
    "speaker.coordinator@example.com"
    "venue.coordinator@example.com"
    "accessibility.coordinator@example.com"
    "travel.hospitality@example.com"
    "entertainment.coordinator@example.com"
    "registration.lead@example.com"
    "broadcast.producer@example.com"
    "stakeholder.manager@example.com"
    "onsite.staff.lead@example.com"
    "data.insights.manager@example.com"
    "sustainability.lead@example.com"
    "executive.protocol@example.com"
)

if ! command -v curl >/dev/null 2>&1; then
    echo "error: curl is required." >&2
    exit 1
fi

if ! command -v jq >/dev/null 2>&1; then
    echo "error: jq is required." >&2
    exit 1
fi

if [[ ! -f "${FOUNDATION_SQL}" || ! -f "${ESTIMATE_SQL}" ]]; then
    echo "error: required Concept seed SQL not found." >&2
    exit 1
fi

API_HOST="${API_BASE#*://}"
API_HOST="${API_HOST%%/*}"
API_HOST="${API_HOST%%:*}"
if [[ "${API_HOST}" != "localhost" && "${API_HOST}" != "127.0.0.1" ]]; then
    echo "error: this seed script is restricted to a local API; API_BASE is '${API_BASE}'." >&2
    echo "Set API_BASE to http://localhost:8080 for local development." >&2
    exit 1
fi

# Runs psql either in the local compose Postgres container or through host psql.
# Keeping this as one helper makes every database touch explicit and recoverable.
run_psql() {
    local -a psql_args=(-v ON_ERROR_STOP=1 -q "$@")
    local container="${DB_CONTAINER}"
    if [[ -z "${container}" ]]; then
        container="$(docker ps \
            --filter "label=com.docker.compose.project=${COMPOSE_PROJECT_NAME}" \
            --filter 'label=com.docker.compose.service=postgres' \
            --format '{{.Names}}' 2>/dev/null | head -1 || true)"
    fi

    if [[ -n "${container}" ]]; then
        docker exec -i "${container}" psql -U "${DB_USER}" -d "${DB_NAME}" "${psql_args[@]}"
    elif command -v psql >/dev/null 2>&1; then
        PGPASSWORD="${PGPASSWORD:-eventorch_dev}" \
            psql -h localhost -p 5433 -U "${DB_USER}" -d "${DB_NAME}" "${psql_args[@]}"
    else
        echo "error: no running Compose postgres service found for project '${COMPOSE_PROJECT_NAME}', and host psql is unavailable. Start the project database or set DB_CONTAINER to its running container name." >&2
        exit 1
    fi
}

if ! run_psql -Atc 'SELECT 1' >/dev/null; then
    echo "error: cannot connect to the local ${DB_NAME} database." >&2
    exit 1
fi

# Generates a BCrypt hash using the same Spring Security class as the backend.
# If the dependency cache is unavailable, use a pre-generated BCrypt hash for
# the same default password; BCrypt embeds its salt, so either form is valid.
password_hash() {
    local crypto_jar
    local logging_jar
    local password_b64
    crypto_jar="$(find "${HOME}/.gradle/caches/modules-2/files-2.1/org.springframework.security/spring-security-crypto" \
        -name 'spring-security-crypto-*.jar' ! -name '*sources*' ! -name '*javadoc*' 2>/dev/null | sort -V | tail -1 || true)"
    logging_jar="$(find "${HOME}/.gradle/caches/modules-2/files-2.1/commons-logging/commons-logging" \
        -name 'commons-logging-*.jar' ! -name '*sources*' ! -name '*javadoc*' 2>/dev/null | sort -V | tail -1 || true)"

    if [[ -n "${crypto_jar}" && -n "${logging_jar}" && -x "$(command -v jshell || true)" ]]; then
        password_b64="$(printf '%s' "${DEFAULT_PASSWORD}" | base64 | tr -d '\n')"
        jshell --class-path "${crypto_jar}:${logging_jar}" <<EOF | sed -n 's/^.*HASH=//p' | tail -1
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
String password = new String(Base64.getDecoder().decode("${password_b64}"), StandardCharsets.UTF_8);
System.out.println("HASH=" + new BCryptPasswordEncoder().encode(password));
/exit
EOF
        return
    fi

    if [[ "${DEFAULT_PASSWORD}" != "0000000000" ]]; then
        echo "error: cannot hash DEFAULT_PASSWORD override; install/cache Spring Security crypto dependencies and jshell." >&2
        return 1
    fi

    echo '$2a$10$04mFjMqONZmU8rWY6q9/UOzsXjN5ZopGDQwrzyIFonoF3LXugr7p2'
}

# Bootstraps demo identities and org membership. This is intentionally the only
# lifecycle-adjacent direct SQL: user/password fixtures are local environment
# setup, not event approval state.
bootstrap_users() {
    local hash
    hash="$(password_hash)"
    run_psql \
        -v "owner_email=${OWNER_EMAIL}" \
        -v "reviewer_email=${REVIEWER_EMAIL}" \
        -v "password_hash=${hash}" <<'SQL'
SELECT set_config('seed.owner_email', :'owner_email', false) \gset
SELECT set_config('seed.reviewer_email', :'reviewer_email', false) \gset
SELECT set_config('seed.password_hash', :'password_hash', false) \gset

DO $$
DECLARE
    v_org_id UUID;
    v_owner_id UUID;
    v_reviewer_id UUID;
    v_owner_email TEXT := current_setting('seed.owner_email');
    v_reviewer_email TEXT := current_setting('seed.reviewer_email');
    v_password_hash TEXT := current_setting('seed.password_hash');
    v_person RECORD;
    v_user_id UUID;
BEGIN
    SELECT u.id INTO v_owner_id
      FROM eventorch.users u
     WHERE LOWER(u.email) = LOWER(v_owner_email)
     LIMIT 1;

    SELECT m.organization_id INTO v_org_id
      FROM eventorch.organization_memberships m
     WHERE m.user_id = v_owner_id
       AND m.status = 'ACTIVE'
     ORDER BY m.created_at ASC
     LIMIT 1;

    IF v_org_id IS NULL THEN
        v_org_id := gen_random_uuid();
        INSERT INTO eventorch.organizations (id, name, slug, plan, settings, org_type, created_at, updated_at)
        VALUES (v_org_id, 'i19n', 'i19n', 'FREE', '{}', 'AGENCY', NOW(), NOW())
        ON CONFLICT DO NOTHING;
        SELECT id INTO v_org_id FROM eventorch.organizations WHERE slug = 'i19n' LIMIT 1;
    END IF;

    -- Keep the identity fixture in one idempotent loop so every planner gets
    -- the same password, onboarding state, and organization membership.
    FOR v_person IN
        SELECT * FROM (VALUES
            (LOWER(v_owner_email), 'Kingsley', 'Ifijeh'),
            (LOWER(v_reviewer_email), 'Binary', 'Art'),
            ('event.coordinator@example.com', 'Aisha', 'Bello'),
            ('project.manager@example.com', 'Marcus', 'Chen'),
            ('operations.manager@example.com', 'Priya', 'Shah'),
            ('production.manager@example.com', 'Daniel', 'Okafor'),
            ('technical.director@example.com', 'Sofia', 'Martins'),
            ('logistics.lead@example.com', 'Tunde', 'Adeyemi'),
            ('budget.manager@example.com', 'Grace', 'Mensah'),
            ('vendor.manager@example.com', 'Liam', 'O''Connor'),
            ('creative.director@example.com', 'Nadia', 'Ibrahim'),
            ('marketing.comms@example.com', 'Ethan', 'Williams'),
            ('content.programme@example.com', 'Chiamaka', 'Nwosu'),
            ('guest.services@example.com', 'Olivia', 'Brown'),
            ('sponsorship.manager@example.com', 'Samuel', 'Johnson'),
            ('event.technologist@example.com', 'Fatima', 'Yusuf'),
            ('staffing.coordinator@example.com', 'Noah', 'Smith'),
            ('risk.security@example.com', 'Maya', 'Patel'),
            ('speaker.coordinator@example.com', 'James', 'Adekunle'),
            ('venue.coordinator@example.com', 'Zainab', 'Musa'),
            ('accessibility.coordinator@example.com', 'Helen', 'Okoro'),
            ('travel.hospitality@example.com', 'Michael', 'Davies'),
            ('entertainment.coordinator@example.com', 'Leila', 'Hassan'),
            ('registration.lead@example.com', 'Peter', 'Ndlovu'),
            ('broadcast.producer@example.com', 'Rachel', 'Kim'),
            ('stakeholder.manager@example.com', 'Ifeoma', 'Eze'),
            ('onsite.staff.lead@example.com', 'Victor', 'Garcia'),
            ('data.insights.manager@example.com', 'Amelia', 'Taylor'),
            ('sustainability.lead@example.com', 'Kofi', 'Boateng'),
            ('executive.protocol@example.com', 'Laura', 'Bennett')
        ) AS people(email, first_name, last_name)
    LOOP
        SELECT u.id INTO v_user_id
          FROM eventorch.users u
         WHERE LOWER(u.email) = v_person.email
         LIMIT 1;

        IF v_user_id IS NULL THEN
            v_user_id := gen_random_uuid();
            INSERT INTO eventorch.users (
                id, email, password_hash, first_name, last_name,
                onboarding_completed, user_type, created_at, updated_at
            ) VALUES (
                v_user_id, v_person.email, v_password_hash,
                v_person.first_name, v_person.last_name,
                TRUE, 'PLANNER', NOW(), NOW()
            );
        ELSE
            UPDATE eventorch.users
               SET password_hash = v_password_hash,
                   first_name = v_person.first_name,
                   last_name = v_person.last_name,
                   onboarding_completed = TRUE,
                   user_type = 'PLANNER',
                   updated_at = NOW()
             WHERE id = v_user_id;
        END IF;

        INSERT INTO eventorch.organization_memberships (
            id, user_id, organization_id, org_role, status, created_at, updated_at
        ) VALUES (
            gen_random_uuid(), v_user_id, v_org_id,
            CASE WHEN v_person.email = LOWER(v_owner_email)
                 THEN 'ORG_ADMIN' ELSE 'ORG_MEMBER' END,
            'ACTIVE', NOW(), NOW()
        )
        ON CONFLICT (user_id, organization_id) DO UPDATE
           SET org_role = CASE WHEN v_person.email = LOWER(v_owner_email)
                               THEN 'ORG_ADMIN' ELSE 'ORG_MEMBER' END,
               status = 'ACTIVE', updated_at = NOW();

        IF v_person.email = LOWER(v_owner_email) THEN
            v_owner_id := v_user_id;
        ELSIF v_person.email = LOWER(v_reviewer_email) THEN
            v_reviewer_id := v_user_id;
        END IF;
    END LOOP;
END $$;
SQL
}

# Calls a JSON endpoint and prints the parsed body. Non-2xx responses are shown
# with their server message so a failed gate is easy to diagnose.
api_json() {
    local method="$1"
    local path="$2"
    local token="$3"
    local body="${4:-}"
    local response
    local status
    local payload

    response="$(mktemp)"
    if [[ -n "${body}" ]]; then
        if [[ -n "${token}" ]]; then
            status="$(curl -sS -o "${response}" -w '%{http_code}' \
                -X "${method}" "${API_BASE}${path}" \
                -H "Authorization: Bearer ${token}" \
                -H 'Content-Type: application/json' \
                -d "${body}")"
        else
            status="$(curl -sS -o "${response}" -w '%{http_code}' \
                -X "${method}" "${API_BASE}${path}" \
                -H 'Content-Type: application/json' \
                -d "${body}")"
        fi
    else
        if [[ -n "${token}" ]]; then
            status="$(curl -sS -o "${response}" -w '%{http_code}' \
                -X "${method}" "${API_BASE}${path}" \
                -H "Authorization: Bearer ${token}")"
        else
            status="$(curl -sS -o "${response}" -w '%{http_code}' \
                -X "${method}" "${API_BASE}${path}")"
        fi
    fi

    payload="$(cat "${response}")"
    rm -f "${response}"

    if [[ "${status}" -lt 200 || "${status}" -ge 300 ]]; then
        echo "error: ${method} ${path} returned HTTP ${status}" >&2
        echo "${payload}" | jq . >&2 || echo "${payload}" >&2
        exit 1
    fi

    echo "${payload}"
}

# Keeps a usable, registered supplier directory after a local database reset.
# Registration goes through the domain API so each supplier gets its user,
# organization, active membership, and supplier profile together.
seed_supplier_directory() {
    local category_index
    local category
    local category_label
    local category_description
    local supplier_count
    local supplier_index
    local supplier_slug
    local supplier_email
    local supplier_exists
    local supplier_name
    local supplier_city
    local supplier_body
    local supplier_response
    local seeded_for_category
    local -a brand_roots=(
        Aster Cedar Northstar Meridian Brightline Riverstone Summit CommonGround
        Skyline Everwell
    )
    local -a cities=(
        "Lagos, Nigeria" "Abuja, Nigeria" "Port Harcourt, Nigeria" "Ibadan, Nigeria"
        "Enugu, Nigeria" "Kano, Nigeria" "Accra, Ghana" "Nairobi, Kenya"
        "Johannesburg, South Africa" "London, United Kingdom"
    )

    for category_index in "${!SUPPLIER_CATEGORIES[@]}"; do
        category="${SUPPLIER_CATEGORIES[$category_index]}"
        category_label="${SUPPLIER_CATEGORY_LABELS[$category_index]}"
        category_description="${SUPPLIER_CATEGORY_DESCRIPTIONS[$category_index]}"
        supplier_slug="${category,,}"
        supplier_slug="${supplier_slug//_/-}"
        supplier_count="$(run_psql -Atc "SELECT COUNT(*) FROM eventorch.supplier_profiles WHERE category = '${category}'")"
        seeded_for_category=0

        for supplier_index in {1..99}; do
            [[ "${supplier_count}" -ge 10 ]] && break

            printf -v supplier_email 'eventorch.seed.%s.%02d@example.com' "${supplier_slug}" "${supplier_index}"
            supplier_exists="$(run_psql -Atc "SELECT CASE WHEN EXISTS (SELECT 1 FROM eventorch.supplier_profiles WHERE LOWER(contact_email) = LOWER('${supplier_email}')) OR EXISTS (SELECT 1 FROM eventorch.users WHERE LOWER(email) = LOWER('${supplier_email}')) THEN 1 ELSE 0 END")"
            if [[ "${supplier_exists}" -gt 0 ]]; then
                continue
            fi

            supplier_name="${brand_roots[$(((supplier_index - 1) % ${#brand_roots[@]}))]} ${category_label} ${supplier_index}"
            supplier_city="${cities[$(((supplier_index - 1) % ${#cities[@]}))]}"
            supplier_body="$(jq -n \
                --arg businessName "${supplier_name}" \
                --arg category "${category}" \
                --arg location "${supplier_city}" \
                --arg contactEmail "${supplier_email}" \
                --arg contactPhone "+234 000 000 0000" \
                --arg website "https://example.com/eventorch/${supplier_slug}/${supplier_index}" \
                --arg description "${category_description} Synthetic local development profile; service coverage includes ${supplier_city}." \
                --arg firstName "Eventorch" \
                --arg lastName "Supplier ${supplier_index}" \
                --arg email "${supplier_email}" \
                --arg password "${SUPPLIER_PASSWORD}" \
                '{businessName:$businessName,category:$category,location:$location,contactEmail:$contactEmail,contactPhone:$contactPhone,website:$website,description:$description,firstName:$firstName,lastName:$lastName,email:$email,password:$password}')"
            supplier_response="$(api_json POST /api/v1/supplier-network/register "" "${supplier_body}")"
            if ! echo "${supplier_response}" | jq -e '.data.user.userType == "SUPPLIER" and .data.activeOrganization.id' >/dev/null; then
                echo "error: supplier registration did not return an active supplier account for ${supplier_email}." >&2
                exit 1
            fi

            supplier_count=$((supplier_count + 1))
            seeded_for_category=$((seeded_for_category + 1))
        done

        if [[ "${supplier_count}" -lt 10 ]]; then
            echo "error: could not seed ten registered suppliers in ${category}." >&2
            exit 1
        fi
        echo "  ${category_label}: ${supplier_count} registered supplier profiles (${seeded_for_category} added)"
    done
}

login() {
    local email="$1"
    curl -fsS "${API_BASE}/api/v1/authentication/login" \
        -H 'Content-Type: application/json' \
        -d "$(jq -n --arg email "${email}" --arg password "${DEFAULT_PASSWORD}" \
            '{email: $email, password: $password}')" \
        | jq -r '.data.accessToken'
}

bootstrap_users

OWNER_TOKEN="$(login "${OWNER_EMAIL}")"
REVIEWER_TOKEN="$(login "${REVIEWER_EMAIL}")"

echo "Seeding registered supplier directory (minimum ten per category):"
seed_supplier_directory

# Prove every seeded identity can authenticate before the lifecycle seed starts.
for planner_email in "${PLANNER_EMAILS[@]}"; do
    planner_token="$(login "${planner_email}")"
    if [[ -z "${planner_token}" || "${planner_token}" == "null" ]]; then
        echo "error: seeded planner ${planner_email} could not authenticate." >&2
        exit 1
    fi
done

OWNER_PROFILE="$(api_json GET /api/v1/users/me "${OWNER_TOKEN}")"
OWNER_ID="$(echo "${OWNER_PROFILE}" | jq -r '.data.id')"
ORG_ID="$(echo "${OWNER_PROFILE}" | jq -r '.data.organization.id')"
REVIEWER_PROFILE="$(api_json GET /api/v1/users/me "${REVIEWER_TOKEN}")"
REVIEWER_ID="$(echo "${REVIEWER_PROFILE}" | jq -r '.data.id')"

EVENT_BODY="$(jq -n \
    --arg name "${EVENT_NAME}" \
    --arg owner "${OWNER_ID}" \
    '{
        name: $name,
        description: "A three-day residential leadership summit where 320 senior leaders turn the 2027-2030 strategy into signed regional commitments.",
        eventType: "CORPORATE_EVENT",
        venueName: "The Brewery",
        venueAddress: "52 Chiswell Street, London EC1Y 4SD, United Kingdom",
        timezone: "Africa/Lagos",
        startDate: "2027-03-16",
        endDate: "2027-03-18",
        attendeeCount: 320,
        planningBudget: 485000,
        corporateClient: "Northwind Industries",
        leadPlannerName: "Kingsley Ifijeh",
        leadPlannerId: $owner,
        planningDeadline: "2027-02-20",
        planningCurrency: "GBP",
        createdFromBrief: true
    }')"

SEED_STEP="event creation"
if [[ -n "${SEED_EVENT_ID}" ]]; then
    if [[ ! "${SEED_EVENT_ID}" =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$ ]]; then
        echo "error: SEED_EVENT_ID must be a UUID." >&2
        exit 1
    fi
    EVENT_ID="${SEED_EVENT_ID}"
    EVENT_SLUG="$(run_psql -Atc "SELECT slug FROM eventorch.events WHERE id = '${EVENT_ID}' AND lead_planner_id = '${OWNER_ID}' AND name = '${EVENT_NAME}'")"
    if [[ -z "${EVENT_SLUG}" ]]; then
        echo "error: SEED_EVENT_ID does not identify an event with this name and lead planner." >&2
        exit 1
    fi
else
    EVENT_RESPONSE="$(api_json POST /api/v1/events "${OWNER_TOKEN}" "${EVENT_BODY}")"
    EVENT_ID="$(echo "${EVENT_RESPONSE}" | jq -r '.data.id')"
    EVENT_SLUG="$(echo "${EVENT_RESPONSE}" | jq -r '.data.slug')"
fi

SEED_STEP="Concept foundation"
FOUNDATION_COUNT="$(run_psql -Atc "SELECT (SELECT COUNT(*) FROM eventorch.brief_documents WHERE event_id = '${EVENT_ID}') + (SELECT COUNT(*) FROM eventorch.brief_understandings WHERE event_id = '${EVENT_ID}') + (SELECT COUNT(*) FROM eventorch.big_idea_versions WHERE plan_id IN (SELECT id FROM eventorch.corporate_event_plans WHERE event_id = '${EVENT_ID}'))")"
if [[ "${FOUNDATION_COUNT}" == 0 ]]; then
run_psql \
    -v "event_id=${EVENT_ID}" \
    -v "owner_id=${OWNER_ID}" \
    -v "reviewer_id=${REVIEWER_ID}" \
    -v "owner_email=${OWNER_EMAIL}" \
    -v "reviewer_email=${REVIEWER_EMAIL}" \
    -v "event_name=${EVENT_NAME}" < "${FOUNDATION_SQL}"
elif [[ "${FOUNDATION_COUNT}" != 3 ]]; then
    echo "error: Concept foundation for ${EVENT_ID} is only partly populated; refusing to duplicate records." >&2
    exit 1
fi

FOUNDATION_VALID="$(run_psql -Atc "SELECT CASE WHEN EXISTS (SELECT 1 FROM eventorch.brief_documents WHERE event_id = '${EVENT_ID}' AND length(raw_text) > 100) AND EXISTS (SELECT 1 FROM eventorch.brief_understandings WHERE event_id = '${EVENT_ID}' AND status = 'CONFIRMED') AND EXISTS (SELECT 1 FROM eventorch.big_idea_versions WHERE plan_id IN (SELECT id FROM eventorch.corporate_event_plans WHERE event_id = '${EVENT_ID}')) THEN 1 ELSE 0 END")"
if [[ "${FOUNDATION_VALID}" != 1 ]]; then
    echo "error: event ${EVENT_ID} has no complete brief, confirmed understanding, and approved Big Idea." >&2
    exit 1
fi

SEED_STEP="approved Concept cost estimate"
run_psql -v "event_id=${EVENT_ID}" -v "owner_id=${OWNER_ID}" < "${ESTIMATE_SQL}"
ESTIMATE_VALID="$(run_psql -Atc "SELECT CASE WHEN EXISTS (SELECT 1 FROM eventorch.budget_estimates WHERE event_id = '${EVENT_ID}' AND status = 'APPROVED' AND latest_approved_version_id IS NOT NULL) THEN 1 ELSE 0 END")"
if [[ "${ESTIMATE_VALID}" != 1 ]]; then
    echo "error: event ${EVENT_ID} has no approved cost estimate." >&2
    exit 1
fi

PLAN_ID="$(run_psql -Atc "SELECT id FROM eventorch.corporate_event_plans WHERE event_id = '${EVENT_ID}' ORDER BY created_at DESC LIMIT 1")"
APPROVED_CONCEPT_COUNT="$(run_psql -Atc "SELECT COUNT(*) FROM eventorch.approvals WHERE event_id = '${EVENT_ID}' AND subject_type = 'EVENT_PLAN' AND status = 'APPROVED'")"
if [[ "${APPROVED_CONCEPT_COUNT}" -eq 0 ]]; then
SEED_STEP="Concept review and client approval"
TEAM_BODY="$(jq -n \
    --arg userId "${REVIEWER_ID}" \
    --arg email "${REVIEWER_EMAIL}" \
    '{
        userId: $userId,
        name: "Binary Art",
        email: $email,
        role: "Concept Reviewer",
        orgType: "INTERNAL",
        layer: "GOVERNANCE",
        eventRole: "REVIEWER"
    }')"
api_json POST "/api/v1/events/${EVENT_ID}/team" "${OWNER_TOKEN}" "${TEAM_BODY}" >/dev/null

CONTACT_BODY="$(jq -n --arg email "${CLIENT_APPROVER_EMAIL}" \
    '{name: "Demo Client Approver", email: $email, role: "Client sponsor"}')"
CONTACT_RESPONSE="$(api_json POST "/api/v1/events/${EVENT_ID}/client-contacts" "${OWNER_TOKEN}" "${CONTACT_BODY}")"
CONTACT_ID="$(echo "${CONTACT_RESPONSE}" | jq -r '.data.id')"

GUARDRAIL_BODY="$(jq -n \
    '{currency: "GBP", targetAmount: 445000, ceilingAmount: 485000, assumptions: "Client-approved Concept guardrail. Detailed sourcing and commitments now belong in Coordination."}')"
api_json PUT "/api/v1/events/${EVENT_ID}/commercial-guardrail" "${OWNER_TOKEN}" "${GUARDRAIL_BODY}" >/dev/null
api_json POST "/api/v1/events/${EVENT_ID}/commercial-guardrail/confirm" "${OWNER_TOKEN}" '{}' >/dev/null

REVIEW_RESPONSE="$(api_json POST "/api/v1/planning/events/${EVENT_ID}/concept-review" "${OWNER_TOKEN}" \
    "$(jq -n --arg reviewerId "${REVIEWER_ID}" '{reviewerId: $reviewerId}')")"
REVIEW_ID="$(echo "${REVIEW_RESPONSE}" | jq -r '.data.id')"
api_json POST "/api/v1/planning/events/${EVENT_ID}/concept-review/${REVIEW_ID}/decide" "${REVIEWER_TOKEN}" \
    '{"decision":"APPROVED","comment":"Concept is ready for client approval."}' >/dev/null

APPROVAL_BODY="$(jq -n \
    --arg subjectId "${PLAN_ID}" \
    --arg contactId "${CONTACT_ID}" \
    --arg eventName "${EVENT_NAME}" \
    '{
        subjectType: "EVENT_PLAN",
        subjectId: $subjectId,
        title: ("Approve " + $eventName + " concept"),
        description: "Approval request for the confirmed Understanding of the Brief, Big Idea, and commercial guardrail.",
        recipientContactId: $contactId,
        dueDate: "2027-02-20"
    }')"
APPROVAL_RESPONSE="$(api_json POST "/api/v1/planning/events/${EVENT_ID}/approvals" "${OWNER_TOKEN}" "${APPROVAL_BODY}")"
APPROVAL_ID="$(echo "${APPROVAL_RESPONSE}" | jq -r '.data.id')"
api_json POST "/api/v1/planning/events/${EVENT_ID}/approvals/${APPROVAL_ID}/send" "${OWNER_TOKEN}" '{"snapshotJson":null}' >/dev/null
PORTAL_ACCESS="$(api_json GET "/api/v1/events/${EVENT_ID}/client-portal-access" "${OWNER_TOKEN}")"
APPROVAL_TOKEN="$(echo "${PORTAL_ACCESS}" | jq -r --arg contactId "${CONTACT_ID}" '.data[] | select(.clientContactId == $contactId) | .token' | head -1)"
if [[ -z "${APPROVAL_TOKEN}" || "${APPROVAL_TOKEN}" == "null" ]]; then
    echo "error: approval was sent, but no client portal token was found for ${CONTACT_ID}." >&2
    exit 1
fi
api_json POST "/api/v1/client/${APPROVAL_TOKEN}/approvals/${APPROVAL_ID}/decide" "" \
    '{"decision":"APPROVED","comment":"Approved for Coordination."}' >/dev/null
fi

SEED_STEP="stage transition"
CONCEPT_STAGE="$(run_psql -Atc "SELECT concept_stage_status FROM eventorch.events WHERE id = '${EVENT_ID}'")"
if [[ "${CONCEPT_STAGE}" == "IN_PROGRESS" ]]; then
    api_json PATCH "/api/v1/events/${EVENT_ID}/stages/CONCEPT/ready" "${OWNER_TOKEN}" '{}' >/dev/null
    CONCEPT_STAGE="READY"
fi
if [[ "${CONCEPT_STAGE}" == "READY" ]]; then
    api_json PATCH "/api/v1/events/${EVENT_ID}/stages/CONCEPT/complete" "${OWNER_TOKEN}" '{}' >/dev/null
elif [[ "${CONCEPT_STAGE}" != "COMPLETE" ]]; then
    echo "error: Concept stage is ${CONCEPT_STAGE}; cannot start Coordination." >&2
    exit 1
fi
COORDINATION_STAGE="$(run_psql -Atc "SELECT coordination_stage_status FROM eventorch.events WHERE id = '${EVENT_ID}'")"
if [[ "${COORDINATION_STAGE}" == "NOT_STARTED" ]]; then
    api_json PATCH "/api/v1/events/${EVENT_ID}/stages/COORDINATION/start" "${OWNER_TOKEN}" '{}' >/dev/null
elif [[ "${COORDINATION_STAGE}" != "IN_PROGRESS" ]]; then
    echo "error: Coordination stage is ${COORDINATION_STAGE}; expected not started or in progress." >&2
    exit 1
fi

SEED_STEP="Coordination proposal and commit"
api_json POST "/api/v1/planning/plans/${PLAN_ID}/coordination/proposal" "${OWNER_TOKEN}" '{}' >/dev/null
api_json POST "/api/v1/planning/plans/${PLAN_ID}/coordination/commit" "${OWNER_TOKEN}" '{}' >/dev/null

# Creates one ADR-020 delivery package through the package APIs. The generated
# service plan says what the event needs; these packages say who is accountable
# for delivering purchasable/internal outcomes against that approved scope.
TEAM_LIST="$(api_json GET "/api/v1/events/${EVENT_ID}/team" "${OWNER_TOKEN}")"

create_delivery_package() {
    local name="$1"
    local outcome="$2"
    local scope="$3"
    local strategy="$4"
    local treatment="$5"
    local category="$6"
    local source_ref="$7"
    local amount="$8"
    local engagement_name="$9"
    local deliverable_name="${10}"
    local task_title="${11}"
    local lead_email="${12}"
    local service_schedule_window="${13}"
    local package_start_date="${14}"
    local package_end_date="${15}"
    local service_delivery_date="${16}"
    local deliverable_due_date="${17}"
    local task_due_date="${18}"
    local deliverable_description="${19}"
    local acceptance_criteria="${20}"
    local task_description="${21}"
    local deliverable_timing_profile="${22}"
    local event_start_date

    local package_body
    local package_response
    local package_id
    local package_workspace
    local accountable_package_member_id
    local engagement_id=""
    local task_body
    local deliverable_id
    local existing_deliverable_due_date
    local existing_deliverable_name
    local task_record
    local task_id
    local task_version
    local existing_task_due_date
    local existing_task_title
    local lead_team_member_id
    local valid_service_coverage=0
    local legacy_deliverable_name=""
    local legacy_task_title=""

    event_start_date="$(run_psql -Atc "SELECT start_date FROM eventorch.events WHERE id = '${EVENT_ID}'")"
    case "${service_schedule_window}" in
        PRE_EVENT|EVENT_DAY|POST_EVENT|HYBRID) valid_service_coverage=1 ;;
    esac
    case "${source_ref}" in
        service-event-day-operations)
            legacy_deliverable_name="Daily operations and safety handover log"
            legacy_task_title="Confirm the live operations roster and escalation contacts"
            ;;
        service-post-event-content)
            legacy_deliverable_name="Approved highlights film and regional commitments pack"
            legacy_task_title="Review the first edit and confirm the delivery permissions"
            ;;
        internal-event-closeout)
            legacy_deliverable_name="Final spend and lessons report"
            legacy_task_title="Reconcile event costs and assign the post-event action owners"
            ;;
    esac
    if [[ "${strategy}" != "INTERNAL" && "${deliverable_due_date}" > "${service_delivery_date}" ]]; then
        echo "error: ${name} has a deliverable due after its provider service ready-by date." >&2
        return 1
    fi
    if [[ ("${strategy}" != "INTERNAL" && "${valid_service_coverage}" != 1) \
        || "${service_delivery_date}" < "${package_start_date}" \
        || "${service_delivery_date}" > "${package_end_date}" \
        || -z "${event_start_date}" \
        || "${package_end_date}" > "${event_start_date}" \
        || "${package_end_date}" == "${event_start_date}" \
        || "${deliverable_due_date}" < "${package_start_date}" \
        || "${deliverable_due_date}" > "${package_end_date}" \
        || "${task_due_date}" < "${package_start_date}" \
        || "${task_due_date}" > "${package_end_date}" ]]; then
        echo "error: ${name} needs valid service coverage, with service, task, and output readiness dates inside a pre-event package window." >&2
        return 1
    fi

    lead_team_member_id="$(echo "${TEAM_LIST}" | jq -r --arg email "${lead_email}" '.data[] | select((.email | ascii_downcase) == $email) | .id' | head -1)"
    if [[ -z "${lead_team_member_id}" || "${lead_team_member_id}" == "null" ]]; then
        echo "error: package lead ${lead_email} is not in the event team." >&2
        return 1
    fi

    package_body="$(jq -n \
        --arg name "${name}" \
        --arg outcome "${outcome}" \
        --arg scope "${scope}" \
        --arg strategy "${strategy}" \
        --arg treatment "${treatment}" \
        --arg category "${category}" \
        --arg sourceRef "${source_ref}" \
        --arg accountable "${lead_team_member_id}" \
        --arg targetStartDate "${package_start_date}" \
        --arg targetEndDate "${package_end_date}" \
        --argjson amount "${amount}" \
        '{
            name: $name,
            outcome: $outcome,
            scope: $scope,
            deliveryStrategy: $strategy,
            budgetTreatment: $treatment,
            reportingCategory: $category,
            sourceType: "GENERATED_SERVICE_PLAN",
            sourceReference: $sourceRef,
            targetStartDate: $targetStartDate,
            targetEndDate: $targetEndDate,
            accountableTeamMemberId: $accountable,
            budgetPurposes: [{label: ($name + " planned budget"), amount: $amount}]
        }')"
    package_id="$(run_psql -Atc "SELECT id FROM eventorch.delivery_packages WHERE event_id = '${EVENT_ID}' AND name = '${name}' ORDER BY created_at DESC LIMIT 1")"
    if [[ -z "${package_id}" ]]; then
        package_response="$(api_json POST "/api/v1/events/${EVENT_ID}/coordination/packages" "${OWNER_TOKEN}" "${package_body}")"
        package_id="$(echo "${package_response}" | jq -r '.data.id')"
    fi

    # Schedule and service changes are correctly locked once a package plan is
    # confirmed. Reopen only this seeded package through the lifecycle API;
    # resubmit the refreshed draft and approve it after all setup is complete.
    local package_status
    package_status="$(run_psql -Atc "SELECT lifecycle_status FROM eventorch.delivery_packages WHERE id = '${package_id}'")"
    if [[ "${package_status}" == "READY" ]]; then
        api_json PATCH "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/status" "${OWNER_TOKEN}" \
            "$(jq -n '{status:"DRAFT",note:"Reopened by the local seed to refresh the package readiness plan before resubmission and Lead Planner approval."}')" >/dev/null
        package_status="DRAFT"
    fi

    package_workspace="$(api_json GET "/api/v1/events/${EVENT_ID}/coordination/workspace" "${OWNER_TOKEN}")"
    accountable_package_member_id="$(echo "${package_workspace}" | jq -r \
        --arg packageId "${package_id}" \
        '.data.packages[] | select(.id == $packageId) | .packageTeam[] | select(.role == "ACCOUNTABLE") | .id' | head -1)"

    if [[ "${strategy}" != "INTERNAL" ]]; then
        local engagement_response
        local service_route
        local service_schedule_matches
        service_route="$([[ "${source_ref}" == "service-av-production" ]] && echo RFP || echo UNDECIDED)"
        engagement_id="$(run_psql -Atc "SELECT id FROM eventorch.service_engagements WHERE delivery_package_id = '${package_id}' AND name = '${engagement_name}' ORDER BY created_at DESC LIMIT 1")"
        if [[ -z "${engagement_id}" ]]; then
            engagement_response="$(api_json POST "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/service-engagements" "${OWNER_TOKEN}" \
                "$(jq -n --arg name "${engagement_name}" --arg brief "${scope}" --arg coordinator "${accountable_package_member_id}" --arg serviceReadyBy "${service_delivery_date}" --arg scheduleWindow "${service_schedule_window}" --argjson estimate "${amount}" --arg route "${service_route}" \
                    '{name: $name, brief: $brief, completionCheck: "Package scope, supplier commitment, readiness materials, and handoff arrangements are recorded.", sourcingRoute: $route, estimatedAmount: $estimate, coordinatorPackageMemberId: $coordinator, targetDeliveryDate: $serviceReadyBy, scheduleWindow: $scheduleWindow}')")"
            engagement_id="$(echo "${engagement_response}" | jq -r '.data.id')"
        else
            service_route="$(run_psql -Atc "SELECT sourcing_route FROM eventorch.service_engagements WHERE id = '${engagement_id}'")"
            service_schedule_matches="$(run_psql -Atc "SELECT CASE WHEN schedule_window = '${service_schedule_window}' AND target_delivery_date = DATE '${service_delivery_date}' THEN 1 ELSE 0 END FROM eventorch.service_engagements WHERE id = '${engagement_id}'")"
            if [[ "${service_schedule_matches}" != 1 ]]; then
                api_json PATCH "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/service-engagements/${engagement_id}" "${OWNER_TOKEN}" \
                    "$(jq -n --arg name "${engagement_name}" --arg brief "${scope}" --arg coordinator "${accountable_package_member_id}" --arg serviceReadyBy "${service_delivery_date}" --arg scheduleWindow "${service_schedule_window}" --argjson estimate "${amount}" --arg route "${service_route}" \
                        '{name:$name,brief:$brief,completionCheck:"Package scope, supplier commitment, readiness materials, and handoff arrangements are recorded.",sourcingRoute:$route,estimatedAmount:$estimate,coordinatorPackageMemberId:$coordinator,targetDeliveryDate:$serviceReadyBy,scheduleWindow:$scheduleWindow}')" >/dev/null
            fi
        fi
        if [[ "${source_ref}" == "service-av-production" && "$(run_psql -Atc "SELECT sourcing_route FROM eventorch.service_engagements WHERE id = '${engagement_id}'")" != "RFP" ]]; then
            api_json PATCH "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/service-engagements/${engagement_id}/sourcing-route" "$(login "${lead_email}")" \
                '{"route":"RFP"}' >/dev/null
        fi
    fi

    deliverable_id="$(run_psql -Atc "SELECT id FROM eventorch.package_deliverables WHERE delivery_package_id = '${package_id}' AND name IN ('${deliverable_name}', '${legacy_deliverable_name}') ORDER BY CASE WHEN name = '${deliverable_name}' THEN 0 ELSE 1 END, created_at DESC LIMIT 1")"
    if [[ -z "${deliverable_id}" ]]; then
        api_json POST "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/deliverables" "${OWNER_TOKEN}" \
        "$(jq -n --arg engagementId "${engagement_id}" --arg name "${deliverable_name}" --arg description "${deliverable_description}" --arg criteria "${acceptance_criteria}" --arg owner "${accountable_package_member_id}" --arg dueDate "${deliverable_due_date}" --arg timingProfile "${deliverable_timing_profile}" \
            '(
                if ($engagementId | length) > 0 then {serviceEngagementId: $engagementId} else {} end
            ) + {
                name: $name,
                description: $description,
                acceptanceCriteria: $criteria,
                ownerPackageMemberId: $owner,
                dueDate: $dueDate,
                timingProfile: $timingProfile
            }')" >/dev/null
    else
        IFS='|' read -r existing_deliverable_due_date existing_deliverable_name <<< "$(run_psql -Atc "SELECT COALESCE(due_date::text, '') || '|' || name FROM eventorch.package_deliverables WHERE id = '${deliverable_id}'")"
        if [[ "${existing_deliverable_due_date}" != "${deliverable_due_date}" \
            || "${existing_deliverable_name}" != "${deliverable_name}" ]]; then
            api_json PATCH "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/deliverables/${deliverable_id}" "${OWNER_TOKEN}" \
                "$(jq -n --arg engagementId "${engagement_id}" --arg name "${deliverable_name}" --arg description "${deliverable_description}" --arg criteria "${acceptance_criteria}" --arg owner "${accountable_package_member_id}" --arg dueDate "${deliverable_due_date}" --arg timingProfile "${deliverable_timing_profile}" \
                    '(
                        if ($engagementId | length) > 0 then {serviceEngagementId: $engagementId} else {} end
                    ) + {
                        name: $name,
                        description: $description,
                        acceptanceCriteria: $criteria,
                        ownerPackageMemberId: $owner,
                        dueDate: $dueDate,
                        timingProfile: $timingProfile,
                        deemedAcceptanceEnabled: false,
                        deemedAcceptanceDays: 5
                    }')" >/dev/null
        fi
    fi

    task_record="$(run_psql -Atc "SELECT id || '|' || version || '|' || COALESCE(due_date::text, '') || '|' || title FROM eventorch.tasks WHERE context_type = 'DELIVERY_PACKAGE_TASK' AND parent_context_id = '${package_id}' AND title IN ('${task_title}', '${legacy_task_title}') ORDER BY CASE WHEN title = '${task_title}' THEN 0 ELSE 1 END, created_at DESC LIMIT 1")"
    if [[ -z "${task_record}" ]]; then
        task_body="$(jq -n \
        --arg title "${task_title}" \
        --arg description "${task_description}" \
        --arg assignee "${accountable_package_member_id}" \
        --arg dueDate "${task_due_date}" \
        '{title:$title,description:$description,priority:"HIGH",assignedPackageMemberId:$assignee,dueDate:$dueDate}')"
        api_json POST "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/tasks" "${OWNER_TOKEN}" \
            "${task_body}" >/dev/null
    else
        IFS='|' read -r task_id task_version existing_task_due_date existing_task_title <<< "${task_record}"
        if [[ "${existing_task_due_date}" != "${task_due_date}" \
            || "${existing_task_title}" != "${task_title}" ]]; then
            api_json PATCH "/api/v1/events/${EVENT_ID}/collaboration/tasks/${task_id}" "${OWNER_TOKEN}" \
                "$(jq -n --arg title "${task_title}" --arg description "${task_description}" --arg assignee "${accountable_package_member_id}" --arg dueDate "${task_due_date}" --argjson version "${task_version}" \
                    '{expectedVersion:$version,title:$title,description:$description,stage:"COORDINATION",assignedPackageMemberId:$assignee,dueDate:$dueDate,priority:"HIGH"}')" >/dev/null
        fi
    fi

    # Update child dates while the existing window still contains them, then
    # apply the new package window. The API rejects any window change that
    # would strand a service, task, output, or decision outside its parent package.
    local package_dates_match
    package_dates_match="$(run_psql -Atc "SELECT CASE WHEN target_start_date = DATE '${package_start_date}' AND target_end_date = DATE '${package_end_date}' THEN 1 ELSE 0 END FROM eventorch.delivery_packages WHERE id = '${package_id}'")"
    if [[ "${package_dates_match}" != 1 ]]; then
        api_json PATCH "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/schedule" "${OWNER_TOKEN}" \
            "$(jq -n --arg startDate "${package_start_date}" --arg endDate "${package_end_date}" \
                '{targetStartDate:$startDate,targetEndDate:$endDate}')" >/dev/null
    fi
    TASKS_SEEDED=$((TASKS_SEEDED + 1))

    if [[ "${source_ref}" == "service-av-production" ]]; then
        AUDIO_VISUAL_PACKAGE_ID="${package_id}"
        AUDIO_VISUAL_ENGAGEMENT_ID="${engagement_id}"
    fi

    # Package submission reviews planning completeness. Supplier sourcing and
    # agreed terms remain in the service flow and can still affect package
    # condition; they are not prerequisites for submitting the package plan.
    if [[ "${package_status}" == "DRAFT" ]]; then
        local package_lead_token
        package_lead_token="$(login "${lead_email}")"
        api_json PATCH "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/status" "${package_lead_token}" \
            "$(jq -n '{status:"PLANNED",note:"Submitted by the local seed for Lead Planner review."}')" >/dev/null
        package_status="$(run_psql -Atc "SELECT lifecycle_status FROM eventorch.delivery_packages WHERE id = '${package_id}'")"
    fi
    if [[ "${package_status}" != "PLANNED" ]]; then
        echo "error: seeded package '${name}' is ${package_status}; expected PLANNED for review." >&2
        return 1
    fi
    PACKAGES_SUBMITTED_FOR_REVIEW=$((PACKAGES_SUBMITTED_FOR_REVIEW + 1))
    SEEDED_PACKAGE_IDS+=("${package_id}")
}

# Readiness dates describe when the package and its services are prepared and
# agreed; every such date ends before the event. Each provider service has its
# own event coverage; package coverage is derived from those service phases.
# Event-day and post-event work is prepared here, then carried out later.
create_delivery_package \
    "Plenary production and broadcast" \
    "The main-room production, interpretation, and recording are ready for the leadership summit." \
    "Stage, AV, streaming, interpretation, comfort monitors, recording, and show-control planning." \
    "HYBRID" "CONTROLLED_BUDGET" "VENUE_AND_PRODUCTION" "service-av-production" 120000 \
    "AV production partner brief" \
    "Technical production plan" \
    "Lock production requirements" \
    "production.manager@example.com" \
    "HYBRID" "2027-02-01" "2027-03-12" "2027-03-10" "2027-03-10" "2027-02-20" \
    "Approved technical plan covering the three-day plenary, interpretation, recording, rehearsal, show crew, and strike." \
    "The production plan, technical rehearsal, interpretation checks, recording plan, crew schedule, and venue handover are approved." \
    "Confirm the production requirements with programme owners and lock the technical rehearsal plan." \
    "PRE_EVENT"

create_delivery_package \
    "Delegate registration and arrival" \
    "Every delegate can register, receive communications, and arrive with a clear joining journey." \
    "Registration platform, delegate communications, badging, helpdesk flow, and onsite check-in." \
    "EXTERNAL" "CONTROLLED_BUDGET" "GUEST_MANAGEMENT" "service-registration" 45000 \
    "Registration operations partner brief" \
    "Registration and arrival playbook" \
    "Confirm delegate data and badging flow" \
    "registration.lead@example.com" \
    "HYBRID" "2027-02-01" "2027-03-12" "2027-03-05" "2027-02-25" "2027-02-10" \
    "A tested delegate journey covering invitations, registration data, confirmations, badges, check-in, and exception handling." \
    "Registration and arrival instructions, badge proofs, check-in tests, and escalation contacts are approved before delegate arrivals." \
    "Confirm delegate data and complete an end-to-end registration and arrival test." \
    "PRE_EVENT"

create_delivery_package \
    "Venue, catering, and hospitality operations" \
    "The physical guest experience is contracted, costed, and operationally safe." \
    "Venue access, rooms, catering, dietary management, movement windows, and dinner hospitality." \
    "HYBRID" "CONTROLLED_BUDGET" "HOSPITALITY_AND_TRAVEL" "service-catering" 120000 \
    "Hospitality operations partner brief" \
    "Hospitality operations schedule" \
    "Confirm venue and catering handover" \
    "venue.coordinator@example.com" \
    "HYBRID" "2027-01-15" "2027-03-12" "2027-03-10" "2027-03-10" "2027-03-01" \
    "A coordinated venue, rooming, catering, dietary, movement, and awards dinner service plan." \
    "The venue access plan, room arrangements, confirmed quantities, dietary register, and service timings are signed off." \
    "Confirm venue access windows, final guest counts, rooming needs, and catering handover." \
    "PRE_EVENT"

create_delivery_package \
    "Strategy authorship and awards experience" \
    "The summit theme becomes a live commitment journey with a credible awards moment." \
    "Facilitation artefacts, regional commitment capture, trophies, ceremony flow, and closing commitment moment." \
    "HYBRID" "CONTROLLED_BUDGET" "PROGRAMME_AND_EXPERIENCE" "service-trophy-fabrication" 60000 \
    "Awards and experience partner brief" \
    "Awards and commitment moment runbook" \
    "Approve awards protocol and commitment capture" \
    "creative.director@example.com" \
    "EVENT_DAY" "2027-02-01" "2027-03-12" "2027-03-08" "2027-03-08" "2027-03-01" \
    "The final facilitated programme, awards protocol, trophy list, and regional commitment capture plan." \
    "The awards sequence, presenter cues, trophy proofs, and commitment capture method are approved for rehearsal." \
    "Approve the awards protocol and test how regional commitments will be recorded." \
    "PRE_EVENT"

create_delivery_package \
    "Branding, compliance, and readiness controls" \
    "The visible event environment and the governance controls are ready before supplier commitments escalate." \
    "Branding, wayfinding, print, accessibility, insurance, health-and-safety, risk assessment, and compliance checks." \
    "HYBRID" "CONTROLLED_BUDGET" "RISK_AND_COMPLIANCE" "service-insurance-compliance" 50000 \
    "Compliance and branding readiness brief" \
    "Compliance and brand readiness checklist" \
    "Run accessibility and risk review" \
    "risk.security@example.com" \
    "PRE_EVENT" "2027-01-15" "2027-03-12" "2027-03-10" "2027-03-10" "2027-02-15" \
    "Evidence that the summit environment, access arrangements, safety controls, and required approvals are ready." \
    "Accessibility actions, insurance evidence, safety controls, signage proofs, and escalation arrangements are reviewed and accepted." \
    "Complete the accessibility and risk review and assign any remaining actions." \
    "PRE_EVENT"

create_delivery_package \
    "Delegate travel and accommodation" \
    "Delegates arriving from 14 countries have clear, accessible travel and accommodation arrangements." \
    "Group accommodation, rooming lists, arrival windows, airport transfers, accessible ground transport, and a guest travel help point. Flights and personal hotel incidentals are excluded." \
    "EXTERNAL" "CONTROLLED_BUDGET" "HOSPITALITY_AND_TRAVEL" "service-delegate-travel" 40000 \
    "Delegate travel and accommodation operations" \
    "Confirmed delegate rooming and arrival plan" \
    "Reconcile rooming lists and publish arrival instructions" \
    "travel.hospitality@example.com" \
    "HYBRID" "2027-02-15" "2027-03-12" "2027-03-08" "2027-03-08" "2027-03-05" \
    "A controlled rooming and arrivals plan with accessible transfer arrangements and named support contacts." \
    "The accommodation block, rooming list, arrival windows, accessible transfers, and escalation contact are confirmed and shared with delegates." \
    "Reconcile the latest delegate list with rooming and transfer needs, then publish the final arrival instructions." \
    "PRE_EVENT"

create_delivery_package \
    "Interpretation and language access" \
    "Leaders from 14 countries can take part in plenary and breakout discussions through two interpretation channels." \
    "Provide professional interpreters for the two language channels, prepare the event glossary, brief speakers, coordinate interpreter shifts, and cover live plenary and breakout sessions. The AV partner supplies interpretation routing and receivers." \
    "EXTERNAL" "CONTROLLED_BUDGET" "PROGRAMME_AND_EXPERIENCE" "service-live-interpretation" 20000 \
    "Live interpretation team" \
    "Interpreter rota and language access plan" \
    "Confirm language needs and brief the interpretation team" \
    "accessibility.coordinator@example.com" \
    "EVENT_DAY" "2027-02-15" "2027-03-12" "2027-03-10" "2027-03-10" "2027-02-20" \
    "A speaker-ready glossary, interpreter rota, channel plan, and coverage schedule for all three summit days." \
    "The two interpretation channels are staffed and tested, speakers have received the glossary, and the coverage plan includes plenaries and breakouts." \
    "Confirm languages and session coverage, prepare the glossary, and complete an interpretation rehearsal with production." \
    "PRE_EVENT"

create_delivery_package \
    "Event-day operations and safety" \
    "The three live summit days run with clear guest support, safe access, and a coordinated response to incidents." \
    "On-site operations desk, steward and security shifts, guest support, incident escalation, accessibility assistance, and daily handovers for 16–18 March." \
    "EXTERNAL" "CONTROLLED_BUDGET" "RISK_AND_COMPLIANCE" "service-event-day-operations" 15000 \
    "On-site operations and safety team" \
    "Event operations, safety, and handover plan" \
    "Approve the event operations roster and escalation contacts" \
    "onsite.staff.lead@example.com" \
    "EVENT_DAY" "2027-01-15" "2027-03-12" "2027-03-12" "2027-03-12" "2027-03-10" \
    "The approved operations and safety readiness plan, with a named roster, guest-support coverage, escalation route, and handover responsibilities." \
    "Event-day roles, safety arrangements, accessibility support, supplier commitments, escalation contacts, and handovers are agreed before the event." \
    "Approve the event operations roster, safety arrangements, and escalation plan with named owners." \
    "PRE_EVENT"

create_delivery_package \
    "Post-event content and commitments" \
    "Northwind receives the approved highlights film and an actionable record of regional commitments." \
    "Edit and caption the summit highlights film, prepare approved photography, consolidate signed regional commitments, and deliver the agreed content set." \
    "EXTERNAL" "CONTROLLED_BUDGET" "PROGRAMME_AND_EXPERIENCE" "service-post-event-content" 15000 \
    "Highlights film and commitments delivery" \
    "Post-event content brief and approval plan" \
    "Agree the content review route and recording permissions" \
    "broadcast.producer@example.com" \
    "POST_EVENT" "2027-02-15" "2027-03-12" "2027-03-08" "2027-03-08" "2027-03-05" \
    "The agreed post-event content scope, permissions, review route, named owners, and commitments-capture plan." \
    "Content scope, recording and image permissions, review deadlines, approval contacts, and the regional commitments handoff are agreed before the event." \
    "Agree the content scope, permissions, review route, and named owners before suppliers are committed." \
    "PRE_EVENT"

create_delivery_package \
    "Financial closeout and event learning" \
    "The event is closed with supplier costs reconciled, outcomes reviewed, and follow-up actions assigned." \
    "Reconcile commitments and invoices, confirm final variance, review delegate feedback, capture lessons, and assign owners to outstanding regional actions." \
    "INTERNAL" "INTERNAL_RESOURCE" "RISK_AND_COMPLIANCE" "internal-event-closeout" 0 \
    "Internal closeout work" \
    "Closeout and event learning plan" \
    "Assign post-event reconciliation and learning review owners" \
    "budget.manager@example.com" \
    "" "2027-02-15" "2027-03-12" "2027-03-12" "2027-03-12" "2027-03-10" \
    "The approved closeout and learning plan, including reconciliation steps, feedback methods, follow-up owners, and review dates." \
    "Closeout responsibilities, invoice reconciliation method, learning review, feedback collection, and follow-up ownership are agreed before the event." \
    "Assign closeout owners and agree how costs, feedback, and follow-up actions will be reviewed after the event." \
    "PRE_EVENT"

# Create a useful RFP draft when one does not exist, and shortlist one
# registered supplier. Never issue a newly created draft automatically; keep
# any existing procurement progress intact.
SUPPLIER_DIRECTORY="$(api_json GET "/api/v1/supplier-network?category=AUDIO_VISUAL" "${OWNER_TOKEN}")"
SUPPLIER_ORGANIZATION_ID="$(echo "${SUPPLIER_DIRECTORY}" | jq -r '.data[0].organizationId')"
if [[ -z "${SUPPLIER_ORGANIZATION_ID}" || "${SUPPLIER_ORGANIZATION_ID}" == "null" ]]; then
    echo "error: no registered Audio Visual supplier is available for the seeded RFP." >&2
    exit 1
fi
SAVED_SUPPLIER="$(api_json POST "/api/v1/supplier-network/${SUPPLIER_ORGANIZATION_ID}/save" "${OWNER_TOKEN}")"
PROVIDER_ID="$(echo "${SAVED_SUPPLIER}" | jq -r '.data.id')"
PROVIDER_NAME="$(echo "${SAVED_SUPPLIER}" | jq -r '.data.name')"
RFP_BODY="$(jq -n \
    --arg title "Plenary production and broadcast partner" \
    --arg scope "Provide staging, plenary audio, lighting, screens, interpretation support, recording, and technical show control for a three-day leadership summit with 320 delegates. Include installation, rehearsal, event-day crew, strike, and a handover plan." \
    --arg evaluationCriteria "Evaluate technical approach and reliability (35%), relevant corporate summit experience (25%), crew and schedule (20%), accessibility and safety plan (10%), and itemized value for money (10%)." \
    '{title:$title,scope:$scope,evaluationCriteria:$evaluationCriteria,responseDeadline:"2027-02-20"}')"
RFP_ID="$(run_psql -Atc "SELECT id FROM eventorch.procurement_rfps WHERE event_id = '${EVENT_ID}' AND service_engagement_id = '${AUDIO_VISUAL_ENGAGEMENT_ID}' AND active = true")"
if [[ -z "${RFP_ID}" ]]; then
    RFP_RESPONSE="$(api_json POST "/api/v1/events/${EVENT_ID}/coordination/procurement/packages/${AUDIO_VISUAL_PACKAGE_ID}/service-needs/${AUDIO_VISUAL_ENGAGEMENT_ID}/rfps" "${OWNER_TOKEN}" "${RFP_BODY}")"
    RFP_ID="$(echo "${RFP_RESPONSE}" | jq -r '.data.id')"
fi
if [[ "$(run_psql -Atc "SELECT COUNT(*) FROM eventorch.rfp_candidates WHERE rfp_id = '${RFP_ID}' AND provider_id = '${PROVIDER_ID}'")" -eq 0 ]]; then
    api_json POST "/api/v1/events/${EVENT_ID}/coordination/procurement/rfps/${RFP_ID}/candidates" "${OWNER_TOKEN}" \
        "$(jq -n --arg providerId "${PROVIDER_ID}" '{providerId:$providerId}')" >/dev/null
fi

PACKAGE_COUNT="$(run_psql -Atc "SELECT COUNT(*) FROM eventorch.delivery_packages WHERE event_id = '${EVENT_ID}' AND lifecycle_status NOT IN ('CANCELLED', 'CLOSED')")"
SERVICE_COVERAGE_COUNT="$(run_psql -Atc "SELECT COUNT(*) FROM eventorch.service_engagements s JOIN eventorch.delivery_packages p ON p.id = s.delivery_package_id WHERE p.event_id = '${EVENT_ID}' AND p.lifecycle_status NOT IN ('CANCELLED', 'CLOSED') AND s.active = true AND s.schedule_window IS NOT NULL AND s.target_delivery_date >= p.target_start_date AND s.target_delivery_date <= p.target_end_date")"
PACKAGE_INVALID_WINDOW_COUNT="$(run_psql -Atc "SELECT COUNT(*) FROM eventorch.delivery_packages p JOIN eventorch.events e ON e.id = p.event_id WHERE p.event_id = '${EVENT_ID}' AND p.lifecycle_status NOT IN ('CANCELLED', 'CLOSED') AND (p.target_start_date IS NULL OR p.target_end_date IS NULL OR p.target_end_date < p.target_start_date OR p.target_end_date >= e.start_date)")"
PACKAGE_COVERAGE_MISMATCH_COUNT="$(run_psql -Atc "SELECT COUNT(*) FROM eventorch.delivery_packages p LEFT JOIN (SELECT delivery_package_id, CASE WHEN COUNT(*) FILTER (WHERE schedule_window IS NULL) > 0 THEN NULL WHEN COUNT(DISTINCT schedule_window) = 1 THEN MIN(schedule_window) ELSE 'HYBRID' END AS expected_coverage FROM eventorch.service_engagements WHERE active = true GROUP BY delivery_package_id) s ON s.delivery_package_id = p.id WHERE p.event_id = '${EVENT_ID}' AND p.lifecycle_status NOT IN ('CANCELLED', 'CLOSED') AND p.schedule_window IS DISTINCT FROM s.expected_coverage")"
SERVICE_INVALID_WINDOW_COUNT="$(run_psql -Atc "SELECT COUNT(*) FROM eventorch.service_engagements s JOIN eventorch.delivery_packages p ON p.id = s.delivery_package_id WHERE p.event_id = '${EVENT_ID}' AND p.lifecycle_status NOT IN ('CANCELLED', 'CLOSED') AND s.active = true AND (s.schedule_window IS NULL OR s.target_delivery_date IS NULL OR p.target_start_date IS NULL OR p.target_end_date IS NULL OR s.target_delivery_date < p.target_start_date OR s.target_delivery_date > p.target_end_date)")"
READINESS_WORK_WINDOW_MISMATCH_COUNT="$(run_psql -Atc "SELECT (SELECT COUNT(*) FROM eventorch.package_deliverables d JOIN eventorch.delivery_packages p ON p.id = d.delivery_package_id WHERE p.event_id = '${EVENT_ID}' AND p.lifecycle_status NOT IN ('CANCELLED', 'CLOSED') AND (d.due_date IS NULL OR p.target_start_date IS NULL OR p.target_end_date IS NULL OR d.due_date < p.target_start_date OR d.due_date > p.target_end_date OR d.due_date >= (SELECT start_date FROM eventorch.events WHERE id = '${EVENT_ID}'))) + (SELECT COUNT(*) FROM eventorch.tasks t JOIN eventorch.delivery_packages p ON p.id = t.parent_context_id WHERE p.event_id = '${EVENT_ID}' AND p.lifecycle_status NOT IN ('CANCELLED', 'CLOSED') AND t.context_type = 'DELIVERY_PACKAGE_TASK' AND (t.due_date IS NULL OR p.target_start_date IS NULL OR p.target_end_date IS NULL OR t.due_date < p.target_start_date OR t.due_date > p.target_end_date OR t.due_date >= (SELECT start_date FROM eventorch.events WHERE id = '${EVENT_ID}'))) + (SELECT COUNT(*) FROM eventorch.package_decisions d JOIN eventorch.delivery_packages p ON p.id = d.delivery_package_id WHERE p.event_id = '${EVENT_ID}' AND p.lifecycle_status NOT IN ('CANCELLED', 'CLOSED') AND (d.due_date IS NULL OR p.target_start_date IS NULL OR p.target_end_date IS NULL OR d.due_date < p.target_start_date OR d.due_date > p.target_end_date OR d.due_date >= (SELECT start_date FROM eventorch.events WHERE id = '${EVENT_ID}')))")"
RFP_STATUS="$(run_psql -Atc "SELECT status FROM eventorch.procurement_rfps WHERE id = '${RFP_ID}'")"
RFP_SHORTLISTED_COUNT="$(run_psql -Atc "SELECT COUNT(*) FROM eventorch.rfp_candidates WHERE rfp_id = '${RFP_ID}'")"
if [[ "${PACKAGE_COUNT}" -lt 10 || "${SERVICE_COVERAGE_COUNT}" -lt 1 ]]; then
    echo "error: seeded event must have at least ten packages and explicitly classified event coverage for provider services." >&2
    exit 1
fi
if [[ "${PACKAGES_SUBMITTED_FOR_REVIEW}" -ne 10 ]]; then
    echo "error: expected ten seeded package plans submitted for Lead Planner review; found ${PACKAGES_SUBMITTED_FOR_REVIEW}." >&2
    exit 1
fi
if [[ "${PACKAGE_INVALID_WINDOW_COUNT}" -ne 0 || "${PACKAGE_COVERAGE_MISMATCH_COUNT}" -ne 0 || "${SERVICE_INVALID_WINDOW_COUNT}" -ne 0 || "${READINESS_WORK_WINDOW_MISMATCH_COUNT}" -ne 0 ]]; then
    echo "error: every package readiness window must end before the event, and all service, task, and output dates must fit inside that window." >&2
    exit 1
fi
if [[ -z "${RFP_STATUS}" || "${RFP_SHORTLISTED_COUNT}" -lt 1 ]]; then
    echo "error: seeded RFP is missing or has no shortlisted supplier." >&2
    exit 1
fi

# Approve only the packages prepared by this seed, after their planning records
# and draft procurement setup are complete. Use the Lead Planner endpoint so
# permissions, readiness checks, activity history and confirmation alerts apply.
# READY approves the package plan; it does not accept completed delivery or
# complete Coordination, and does not issue supplier invitations.
SEED_STEP="Lead Planner package approvals"
for package_id in "${SEEDED_PACKAGE_IDS[@]}"; do
    package_status="$(run_psql -Atc "SELECT lifecycle_status FROM eventorch.delivery_packages WHERE id = '${package_id}' AND event_id = '${EVENT_ID}'")"
    if [[ "${package_status}" == "PLANNED" ]]; then
        api_json PATCH "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/status" "${OWNER_TOKEN}" \
            "$(jq -n '{status:"READY",note:"Approved for the plan by the Lead Planner for the local seeded event."}')" >/dev/null
        package_status="$(run_psql -Atc "SELECT lifecycle_status FROM eventorch.delivery_packages WHERE id = '${package_id}' AND event_id = '${EVENT_ID}'")"
    fi
    if [[ "${package_status}" != "READY" ]]; then
        echo "error: seeded package ${package_id} is ${package_status}; expected READY after Lead Planner approval." >&2
        exit 1
    fi
    PACKAGES_APPROVED_FOR_PLAN=$((PACKAGES_APPROVED_FOR_PLAN + 1))
done
if [[ "${PACKAGES_APPROVED_FOR_PLAN}" -ne 10 ]]; then
    echo "error: expected ten seeded package plans approved by the Lead Planner; found ${PACKAGES_APPROVED_FOR_PLAN}." >&2
    exit 1
fi

WORKSPACE_SUMMARY="$(api_json GET "/api/v1/events/${EVENT_ID}/coordination/workspace" "${OWNER_TOKEN}")"
SNAPSHOT_SUMMARY="$(api_json GET "/api/v1/planning/plans/events/${EVENT_ID}/dashboard-snapshot" "${OWNER_TOKEN}")"

echo
echo "Seeded real lifecycle event:"
echo "  Event:      ${EVENT_NAME}"
echo "  Event ID:   ${EVENT_ID}"
echo "  Event slug: ${EVENT_SLUG}"
echo "  Plan ID:    ${PLAN_ID}"
echo "  Active packages: ${PACKAGE_COUNT}, with all readiness work due before the event"
echo "  Package review: ${PACKAGES_APPROVED_FOR_PLAN} seeded plans approved by the Lead Planner"
echo "  Owner:      ${OWNER_EMAIL} / ${DEFAULT_PASSWORD}"
echo "  Reviewer:   ${REVIEWER_EMAIL} / ${DEFAULT_PASSWORD}"
echo "  Planners:   ${#PLANNER_EMAILS[@]} seeded accounts; all use the same password"
printf '    - %s\n' "${PLANNER_EMAILS[@]}"
echo "  Open:       http://localhost:3003/events/${EVENT_ID}/overview"
echo
echo "Proof:"
echo "  Concept locked: $(echo "${SNAPSHOT_SUMMARY}" | jq -r '.data.overview.conceptLocked')"
echo "  Brief status:   $(api_json GET "/api/v1/planning/plans/${PLAN_ID}/understanding" "${OWNER_TOKEN}" | jq -r '.data.status')"
echo "  Packages:       $(echo "${WORKSPACE_SUMMARY}" | jq -r '.data.packages | length')"
echo "  RFP status:     ${RFP_STATUS} (${RFP_SHORTLISTED_COUNT} supplier candidates; existing progress preserved)"
echo "  Services:       $(echo "${SNAPSHOT_SUMMARY}" | jq -r '.data.serviceGraph.nodes | length')"
echo "  Tasks:          ${TASKS_SEEDED} package-level tasks, assigned to package owners"
echo "  Suppliers:      $(run_psql -Atc 'SELECT COUNT(*) FROM eventorch.supplier_profiles') registered profiles across all categories"
echo "  Supplier logins: eventorch.seed.<category>-NN@example.com / ${SUPPLIER_PASSWORD}"
echo "  RFP:            ${RFP_STATUS}, ${RFP_SHORTLISTED_COUNT} supplier candidates"
