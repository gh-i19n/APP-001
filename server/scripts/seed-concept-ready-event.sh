#!/usr/bin/env bash
#
# Create a real Eventorch demo event by walking the same lifecycle path the app
# expects:
#   1. Bootstrap the two local demo users.
#   2. Create the event through the HTTP API, so EventService also creates the
#      CorporateEventPlan and lead-planner team row.
#   3. Seed deterministic Concept facts directly, avoiding flaky live AI calls.
#   4. Use the real guardrail, internal-review, client-approval, stage, budget,
#      and Coordination-generation endpoints to move the event forward.
#
# Usage:
#   ./server/scripts/seed-concept-ready-event.sh
#   ./server/scripts/seed-concept-ready-event.sh "Northwind Summit Demo"
#
# All seeded planning-team accounts are forced back to password 0000000000 on
# every run. These are local lifecycle-demo identities, not production users:
#   kinxly@gmail.com
#   binaryart1.0@gmail.com

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
FOUNDATION_SQL="${SCRIPT_DIR}/seed-real-lifecycle-event-foundation.sql"

API_BASE="${API_BASE:-http://localhost:8080}"
DB_USER="${DB_USER:-eventorch}"
DB_NAME="${DB_NAME:-eventorch}"
OWNER_EMAIL="${OWNER_EMAIL:-kinxly@gmail.com}"
REVIEWER_EMAIL="${REVIEWER_EMAIL:-binaryart1.0@gmail.com}"
DEFAULT_PASSWORD="${DEFAULT_PASSWORD:-0000000000}"
EVENT_NAME="${1:-Northwind Global Leadership Summit 2027}"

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

if [[ ! -f "${FOUNDATION_SQL}" ]]; then
    echo "error: ${FOUNDATION_SQL} not found." >&2
    exit 1
fi

# Runs psql either in the local compose Postgres container or through host psql.
# Keeping this as one helper makes every database touch explicit and recoverable.
run_psql() {
    local -a psql_args=(-v ON_ERROR_STOP=1 -q "$@")
    local container
    container="$(docker ps --filter "ancestor=postgres:16-alpine" --format '{{.Names}}' 2>/dev/null | head -1 || true)"

    if [[ -n "${container}" ]]; then
        docker exec -i "${container}" psql -U "${DB_USER}" -d "${DB_NAME}" "${psql_args[@]}"
    elif command -v psql >/dev/null 2>&1; then
        PGPASSWORD="${PGPASSWORD:-eventorch_dev}" \
            psql -h localhost -p 5433 -U "${DB_USER}" -d "${DB_NAME}" "${psql_args[@]}"
    else
        echo "error: no running postgres:16-alpine container and no psql on PATH." >&2
        exit 1
    fi
}

# Generates a BCrypt hash using the same Spring Security class as the backend.
# If the dependency cache is unavailable, use a pre-generated BCrypt hash for
# the same default password; BCrypt embeds its salt, so either form is valid.
password_hash() {
    local crypto_jar
    local logging_jar
    crypto_jar="$(find "${HOME}/.gradle/caches/modules-2/files-2.1/org.springframework.security/spring-security-crypto" \
        -name 'spring-security-crypto-*.jar' ! -name '*sources*' ! -name '*javadoc*' 2>/dev/null | sort -V | tail -1 || true)"
    logging_jar="$(find "${HOME}/.gradle/caches/modules-2/files-2.1/commons-logging/commons-logging" \
        -name 'commons-logging-*.jar' ! -name '*sources*' ! -name '*javadoc*' 2>/dev/null | sort -V | tail -1 || true)"

    if [[ -n "${crypto_jar}" && -n "${logging_jar}" && -x "$(command -v jshell || true)" ]]; then
        jshell --class-path "${crypto_jar}:${logging_jar}" <<EOF | sed -n 's/^.*HASH=//p' | tail -1
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
System.out.println("HASH=" + new BCryptPasswordEncoder().encode("${DEFAULT_PASSWORD}"));
/exit
EOF
        return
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
        timezone: "Europe/London",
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

EVENT_RESPONSE="$(api_json POST /api/v1/events "${OWNER_TOKEN}" "${EVENT_BODY}")"
EVENT_ID="$(echo "${EVENT_RESPONSE}" | jq -r '.data.id')"
EVENT_SLUG="$(echo "${EVENT_RESPONSE}" | jq -r '.data.slug')"

run_psql \
    -v "event_id=${EVENT_ID}" \
    -v "owner_id=${OWNER_ID}" \
    -v "reviewer_id=${REVIEWER_ID}" \
    -v "owner_email=${OWNER_EMAIL}" \
    -v "reviewer_email=${REVIEWER_EMAIL}" \
    -v "event_name=${EVENT_NAME}" < "${FOUNDATION_SQL}"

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

CONTACT_BODY="$(jq -n --arg email "${REVIEWER_EMAIL}" \
    '{name: "Binary Art", email: $email, role: "Client sponsor"}')"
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

PLAN_ID="$(api_json GET "/api/v1/planning/plans/events/${EVENT_ID}/dashboard-snapshot" "${OWNER_TOKEN}" \
    | jq -r '.data.overview.planId')"

APPROVAL_BODY="$(jq -n \
    --arg subjectId "${PLAN_ID}" \
    --arg contactId "${CONTACT_ID}" \
    '{
        subjectType: "EVENT_PLAN",
        subjectId: $subjectId,
        title: "Approve Northwind leadership summit concept",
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

api_json PATCH "/api/v1/events/${EVENT_ID}/stages/CONCEPT/ready" "${OWNER_TOKEN}" '{}' >/dev/null
api_json PATCH "/api/v1/events/${EVENT_ID}/stages/CONCEPT/complete" "${OWNER_TOKEN}" '{}' >/dev/null
api_json PATCH "/api/v1/events/${EVENT_ID}/stages/COORDINATION/start" "${OWNER_TOKEN}" '{}' >/dev/null

api_json POST "/api/v1/planning/plans/${PLAN_ID}/coordination/proposal" "${OWNER_TOKEN}" '{}' >/dev/null
api_json POST "/api/v1/planning/plans/${PLAN_ID}/coordination/commit" "${OWNER_TOKEN}" '{}' >/dev/null

# Creates one ADR-020 delivery package through the package APIs. The generated
# service plan says what the event needs; these packages say who is accountable
# for delivering purchasable/internal outcomes against that approved scope.
TEAM_LIST="$(api_json GET "/api/v1/events/${EVENT_ID}/team" "${OWNER_TOKEN}")"
ACCOUNTABLE_TEAM_MEMBER_ID="$(echo "${TEAM_LIST}" | jq -r --arg ownerId "${OWNER_ID}" '.data[] | select(.userId == $ownerId) | .id' | head -1)"
if [[ -z "${ACCOUNTABLE_TEAM_MEMBER_ID}" || "${ACCOUNTABLE_TEAM_MEMBER_ID}" == "null" ]]; then
    ACCOUNTABLE_TEAM_MEMBER_ID="$(echo "${TEAM_LIST}" | jq -r '.data[0].id')"
fi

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

    local package_body
    local package_response
    local package_id
    local package_workspace
    local accountable_package_member_id
    local allocation_response
    local allocation_id
    local engagement_id=""

    package_body="$(jq -n \
        --arg name "${name}" \
        --arg outcome "${outcome}" \
        --arg scope "${scope}" \
        --arg strategy "${strategy}" \
        --arg treatment "${treatment}" \
        --arg category "${category}" \
        --arg sourceRef "${source_ref}" \
        --arg accountable "${ACCOUNTABLE_TEAM_MEMBER_ID}" \
        '{
            name: $name,
            outcome: $outcome,
            scope: $scope,
            deliveryStrategy: $strategy,
            budgetTreatment: $treatment,
            reportingCategory: $category,
            sourceType: "GENERATED_SERVICE_PLAN",
            sourceReference: $sourceRef,
            targetStartDate: "2027-01-15",
            targetEndDate: "2027-03-18",
            accountableTeamMemberId: $accountable
        }')"
    package_response="$(api_json POST "/api/v1/events/${EVENT_ID}/coordination/packages" "${OWNER_TOKEN}" "${package_body}")"
    package_id="$(echo "${package_response}" | jq -r '.data.id')"
    package_workspace="$(api_json GET "/api/v1/events/${EVENT_ID}/coordination/workspace" "${OWNER_TOKEN}")"
    accountable_package_member_id="$(echo "${package_workspace}" | jq -r \
        --arg packageId "${package_id}" \
        '.data.packages[] | select(.id == $packageId) | .packageTeam[] | select(.role == "ACCOUNTABLE") | .id' | head -1)"

    allocation_response="$(api_json POST "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/commercial/allocations" "${OWNER_TOKEN}" \
        "$(jq -n --arg label "${name} budget allocation" --arg treatment "${treatment}" --argjson amount "${amount}" \
            '{label: $label, fundingTreatment: $treatment, amount: $amount, notes: "Seeded from approved Concept budget lines after Coordination generation."}')")"
    allocation_id="$(echo "${allocation_response}" | jq -r '.data.id')"

    if [[ "${strategy}" != "INTERNAL" ]]; then
        local engagement_response
        engagement_response="$(api_json POST "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/service-engagements" "${OWNER_TOKEN}" \
            "$(jq -n --arg name "${engagement_name}" --arg brief "${scope}" --arg coordinator "${accountable_package_member_id}" \
                '{name: $name, brief: $brief, status: "BRIEF_READY", providerId: null, coordinatorPackageMemberId: $coordinator, targetDeliveryDate: "2027-03-10"}')")"
        engagement_id="$(echo "${engagement_response}" | jq -r '.data.id')"
    fi

    api_json POST "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/deliverables" "${OWNER_TOKEN}" \
        "$(jq -n --arg engagementId "${engagement_id}" --arg name "${deliverable_name}" --arg owner "${accountable_package_member_id}" \
            '{
                serviceEngagementId: ($engagementId | select(length > 0)),
                name: $name,
                description: "Inspectable output for this delivery package.",
                acceptanceCriteria: "Accepted by the accountable planner against the approved concept scope.",
                ownerPackageMemberId: $owner,
                dueDate: "2027-03-10"
            }')" >/dev/null

    api_json POST "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/commercial/ledger" "${OWNER_TOKEN}" \
        "$(jq -n --arg allocationId "${allocation_id}" --arg engagementId "${engagement_id}" --argjson amount "${amount}" \
            '{
                packageAllocationId: $allocationId,
                serviceEngagementId: ($engagementId | select(length > 0)),
                parentEntryId: null,
                supersedesEntryId: null,
                entryType: "PACKAGE_ESTIMATE",
                status: "APPROVED",
                amount: $amount,
                currency: "GBP",
                reference: "SEED-CONCEPT-APPROVED",
                description: "Package estimate seeded from the approved Concept commercial guardrail.",
                effectiveDate: "2027-01-15"
            }')" >/dev/null

    api_json PATCH "/api/v1/events/${EVENT_ID}/coordination/packages/${package_id}/status" "${OWNER_TOKEN}" \
        '{"status":"PLANNED"}' >/dev/null
}

create_delivery_package \
    "Plenary production and broadcast" \
    "The main-room production, interpretation, and recording are ready for the leadership summit." \
    "Stage, AV, streaming, interpretation, comfort monitors, recording, and show-control planning." \
    "HYBRID" "CONTROLLED_BUDGET" "VENUE_AND_PRODUCTION" "service-av-production" 120000 \
    "AV production partner brief" \
    "Technical production plan" \
    "Lock production requirements"

create_delivery_package \
    "Delegate registration and arrival" \
    "Every delegate can register, receive communications, and arrive with a clear joining journey." \
    "Registration platform, delegate communications, badging, helpdesk flow, and onsite check-in." \
    "EXTERNAL" "CONTROLLED_BUDGET" "GUEST_MANAGEMENT" "service-registration" 45000 \
    "Registration operations partner brief" \
    "Registration and arrival playbook" \
    "Confirm delegate data and badging flow"

create_delivery_package \
    "Venue, catering, and hospitality operations" \
    "The physical guest experience is contracted, costed, and operationally safe." \
    "Venue access, rooms, catering, dietary management, movement windows, and dinner hospitality." \
    "HYBRID" "CONTROLLED_BUDGET" "HOSPITALITY_AND_TRAVEL" "service-catering" 120000 \
    "Hospitality operations partner brief" \
    "Hospitality operations schedule" \
    "Confirm venue and catering handover"

create_delivery_package \
    "Strategy authorship and awards experience" \
    "The summit theme becomes a live commitment journey with a credible awards moment." \
    "Facilitation artefacts, regional commitment capture, trophies, ceremony flow, and closing commitment moment." \
    "HYBRID" "CONTROLLED_BUDGET" "PROGRAMME_AND_EXPERIENCE" "service-trophy-fabrication" 60000 \
    "Awards and experience partner brief" \
    "Awards and commitment moment runbook" \
    "Approve awards protocol and commitment capture"

create_delivery_package \
    "Branding, compliance, and readiness controls" \
    "The visible event environment and the governance controls are ready before supplier commitments escalate." \
    "Branding, wayfinding, print, accessibility, insurance, health-and-safety, risk assessment, and compliance checks." \
    "HYBRID" "CONTROLLED_BUDGET" "RISK_AND_COMPLIANCE" "service-insurance-compliance" 50000 \
    "Compliance and branding readiness brief" \
    "Compliance and brand readiness checklist" \
    "Run accessibility and risk review"

WORKSPACE_SUMMARY="$(api_json GET "/api/v1/events/${EVENT_ID}/coordination/workspace" "${OWNER_TOKEN}")"
SNAPSHOT_SUMMARY="$(api_json GET "/api/v1/planning/plans/events/${EVENT_ID}/dashboard-snapshot" "${OWNER_TOKEN}")"

echo
echo "Seeded real lifecycle event:"
echo "  Event:      ${EVENT_NAME}"
echo "  Event ID:   ${EVENT_ID}"
echo "  Event slug: ${EVENT_SLUG}"
echo "  Plan ID:    ${PLAN_ID}"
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
echo "  Services:       $(echo "${SNAPSHOT_SUMMARY}" | jq -r '.data.serviceGraph.nodes | length')"
