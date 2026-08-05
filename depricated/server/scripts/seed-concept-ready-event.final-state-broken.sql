-- ---------------------------------------------------------------------------
-- Dev seed: a demo event showing the ADR-020 Concept-to-Coordination journey.
--
-- WHY THIS EXISTS
-- The new commercial backbone is easier to judge with data you can click
-- through. Building that by hand means creating an event, confirming the Brief
-- Understanding and Big Idea, defining the Concept commercial guardrail,
-- requesting client approval, completing Concept, then creating packages,
-- assignments, service engagements, deliverables, tasks, allocations, ledger
-- entries, and a baseline. This script mints that state directly so the loop is
-- one command.
--
-- WHAT THIS PROVES
-- The Plan foundation gate (PlanReadinessEvaluator's PLAN_FOUNDATION group)
-- has eight BLOCKER checks. This seeds all eight green:
--
--   BRIEF_CONFIRMED         ✓  brief_understandings.status = CONFIRMED
--   BIG_IDEA_APPROVED       ✓  plan.big_idea_json.status  = APPROVED
--   EVENT_BASELINE_DEFINED  ✓  name, summary, date, venue, attendees, type
--   OBJECTIVES_DEFINED      ✓  three plan_objectives rows
--   SCOPE_DEFINED           ✓  brief scope.inclusions/exclusions/deliverables
--   OPEN_QUESTIONS_RESOLVED ✓  no open planning_issue rows
--   COMMERCIAL_GUARDRAIL_CONFIRMED ✓ confirmed client target and ceiling
--   EVENT_PLAN_APPROVED            ✓ approved client Concept approval and lock
--
-- Coordination is then started from that approved boundary: package portfolio,
-- package accountability, service engagements, package deliverables, human work
-- items, commercial allocations, append-only ledger entries, and a baseline
-- snapshot are all present.
--
-- IT WRITES ROWS, NOT DOMAIN OBJECTS
-- This is a dev fixture, not production code — it bypasses the application
-- services and their invariants on purpose, for speed. That means it can drift
-- if stored JSON payloads or seed-only table expectations change shape. The
-- hand-written payloads are CorporateEventNormalization, BigIdea, approval
-- snapshot, commercial baseline snapshot, package/demo tasks, and ledger facts.
--
-- USAGE
--   Prefer the wrapper: server/scripts/seed-concept-ready-event.sh
--   Direct:
--     docker exec -i server-postgres-1 psql -U eventorch -d eventorch \
--       -v event_name="'My Event'" -v owner_email="'kinxly@gmail.com'" \
--       -f - < server/scripts/seed-concept-ready-event.sql
-- ---------------------------------------------------------------------------

-- Defaults, so the script runs bare with no -v flags. `\if :{?var}` is psql's
-- "is this variable defined" test — it leaves an explicitly-passed value alone.
\if :{?event_name}
\else
    \set event_name '\'Northwind Global Leadership Summit 2027\''
\endif
\if :{?owner_email}
\else
    \set owner_email '\'kinxly@gmail.com\''
\endif
\if :{?frontend_origin}
\else
    \set frontend_origin '\'http://localhost:3003\''
\endif

-- psql does NOT substitute :variables inside dollar-quoted strings, and the
-- seed body below is one big dollar-quoted DO block. Parking the values in
-- session GUCs is the standard way across that boundary: set_config here,
-- current_setting() inside the block. Output is redirected because these are
-- plumbing, not results worth printing.
\o /dev/null
SELECT set_config('seed.event_name', :event_name, false);
SELECT set_config('seed.owner_email', :owner_email, false);
SELECT set_config('seed.frontend_origin', :frontend_origin, false);
\o

DO $seed$
DECLARE
    -- Identity of the rows we are about to create. Pre-assigning the UUIDs
    -- (rather than relying on column defaults) is what lets every child row
    -- below reference its parent without a round-trip.
    v_event_id       UUID := gen_random_uuid();
    v_plan_id        UUID := gen_random_uuid();
    v_understanding  UUID := gen_random_uuid();
    v_version_id     UUID := gen_random_uuid();
    v_big_idea_ver   UUID := gen_random_uuid();
    v_event_document_id UUID := gen_random_uuid();
    v_brief_document_id UUID := gen_random_uuid();
    v_guardrail_id   UUID := gen_random_uuid();
    v_scope_issue_id UUID := gen_random_uuid();
    v_budget_issue_id UUID := gen_random_uuid();
    v_review_id      UUID := gen_random_uuid();
    v_client_id      UUID := gen_random_uuid();
    v_approval_id    UUID := gen_random_uuid();
    v_coord_plan_id  UUID := gen_random_uuid();
    v_budget_id      UUID := gen_random_uuid();
    v_baseline_id    UUID := gen_random_uuid();

    v_lead_member_id       UUID := gen_random_uuid();
    v_commercial_member_id UUID := gen_random_uuid();
    v_production_member_id UUID := gen_random_uuid();
    v_delegate_member_id   UUID := gen_random_uuid();
    v_client_member_id     UUID := gen_random_uuid();
    v_reviewer_user_id     UUID := gen_random_uuid();

    v_strategy_pkg_id UUID := gen_random_uuid();
    v_production_pkg_id UUID := gen_random_uuid();
    v_hospitality_pkg_id UUID := gen_random_uuid();
    v_delegate_pkg_id UUID := gen_random_uuid();
    v_awards_pkg_id UUID := gen_random_uuid();

    v_strategy_alloc_id UUID := gen_random_uuid();
    v_production_alloc_id UUID := gen_random_uuid();
    v_hospitality_alloc_id UUID := gen_random_uuid();
    v_delegate_alloc_id UUID := gen_random_uuid();
    v_awards_alloc_id UUID := gen_random_uuid();

    v_av_service_id UUID := gen_random_uuid();
    v_catering_service_id UUID := gen_random_uuid();
    v_accommodation_service_id UUID := gen_random_uuid();
    v_registration_service_id UUID := gen_random_uuid();
    v_awards_service_id UUID := gen_random_uuid();

    v_org_id         UUID;
    v_owner_id       UUID;
    v_owner_name     TEXT;
    v_owner_email    TEXT := current_setting('seed.owner_email');
    v_reviewer_email TEXT;

    v_name           TEXT := current_setting('seed.event_name');
    v_slug           TEXT;
    v_event_code     TEXT;
    v_alpha          TEXT;

    -- Event dates. Fixed rather than relative so they always agree with the
    -- dates written into the brief JSON below — one source of truth for the
    -- fixture's story. Bump both together when 2027 stops being the future.
    v_start_date     DATE := DATE '2027-03-15';
    v_end_date       DATE := DATE '2027-03-17';

    v_brief_json     TEXT;
    v_big_idea_json  TEXT;
    v_raw_brief_text TEXT;
    v_concept_snapshot_json TEXT;
    v_concept_snapshot_hash TEXT;
BEGIN
    -- ── Owner and tenant ────────────────────────────────────────────────────
    -- Everything in Eventorch is organization-scoped, so the seeded event has
    -- to belong to a real user's org or it will be invisible to that user.
    SELECT u.id,
           TRIM(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, ''))
      INTO v_owner_id, v_owner_name
      FROM eventorch.users u
     WHERE LOWER(u.email) = LOWER(v_owner_email);

    IF v_owner_id IS NULL THEN
        RAISE EXCEPTION 'No user with email %. Register one first, or pass -v owner_email=''...''', v_owner_email;
    END IF;

    SELECT m.organization_id INTO v_org_id
      FROM eventorch.organization_memberships m
     WHERE m.user_id = v_owner_id
     LIMIT 1;

    IF v_org_id IS NULL THEN
        RAISE EXCEPTION 'User % belongs to no organization.', v_owner_email;
    END IF;

    IF v_owner_name IS NULL OR v_owner_name = '' THEN
        v_owner_name := v_owner_email;
    END IF;

    v_reviewer_email := 'maya.okafor+' || LOWER(SUBSTRING(REPLACE(v_event_id::TEXT, '-', '') FOR 8))
        || '@eventorch.example';

    -- A real second user makes the Concept internal-review lifecycle visible
    -- in the UI. The event owner cannot review their own concept, and the
    -- review picker only lists team members with user accounts.
    INSERT INTO eventorch.users (
        id, email, password_hash, first_name, last_name, onboarding_completed,
        user_type, created_at, updated_at
    ) VALUES (
        v_reviewer_user_id, v_reviewer_email,
        '$2a$10$seededConceptReviewerNotForLogin000000000000000000000000000',
        'Maya', 'Okafor', TRUE, 'PLANNER', NOW(), NOW()
    );

    INSERT INTO eventorch.organization_memberships (
        id, user_id, organization_id, org_role, status, created_at, updated_at
    ) VALUES (
        gen_random_uuid(), v_reviewer_user_id, v_org_id, 'ORG_MEMBER', 'ACTIVE', NOW(), NOW()
    );

    -- ── Slug and event code ─────────────────────────────────────────────────
    -- Mirrors Event.generateSlug / Event.generateEventCode exactly. These are
    -- derived in the domain model, not the database, so a hand-written row has
    -- to reproduce the same derivation or the frontend's slug-based routes
    -- (/events/{slug}) will not resolve.
    v_slug := REGEXP_REPLACE(
                  REGEXP_REPLACE(
                      REGEXP_REPLACE(LOWER(v_name), '[^a-z0-9 -]', '', 'g'),
                      '\s+', '-', 'g'),
                  '(^-|-$)', '', 'g')
              || '-' || LOWER(SUBSTRING(REPLACE(v_event_id::TEXT, '-', '') FOR 6));

    v_alpha := REGEXP_REPLACE(UPPER(v_name), '[^A-Z]', '', 'g');
    v_event_code := SUBSTRING(
                        CASE WHEN v_alpha = '' THEN 'EVNT' ELSE v_alpha || 'XXXX' END
                        FOR 4)
                    || '-' || UPPER(SUBSTRING(REPLACE(v_event_id::TEXT, '-', '') FOR 4));

    -- ── The Understanding of the Brief ──────────────────────────────────────
    -- A CorporateEventNormalization, the structured reading of the client's
    -- brief that every downstream engine consumes. Written richly on purpose:
    -- the budget estimator is AI-backed and prompts from this document, so a
    -- thin brief produces a thin estimate that exercises none of the scope
    -- and uncatalogued-item paths this fixture exists to test.
    --
    -- `scope` is load-bearing for the gate — SCOPE_DEFINED passes when any of
    -- inclusions/exclusions/deliverables is non-empty. `clarificationQuestions`
    -- and `contradictions` stay empty: an open question would fail the
    -- OPEN_QUESTIONS_RESOLVED check.
    v_brief_json := $json${
      "eventIdentity": {
        "eventName": "Northwind Global Leadership Summit 2027",
        "hostOrganisation": "Northwind Industries",
        "dates": ["2027-03-15", "2027-03-16", "2027-03-17"],
        "duration": "3 days",
        "eventType": "Leadership summit",
        "timezone": "Europe/London"
      },
      "objectives": {
        "primaryObjective": "Align the top 320 leaders behind the 2027-2030 growth strategy and secure visible commitment to it.",
        "secondaryObjectives": [
          "Build cross-region working relationships between the regional MDs and the central functions",
          "Introduce the new operating model and the behaviours it depends on",
          "Recognise the highest-performing regional teams of 2026"
        ],
        "kpis": [
          "90% of delegates can articulate the three strategic priorities unprompted at exit survey",
          "Post-event leadership confidence score of 8.0 or above",
          "100% of regional MDs leave with a signed regional commitment plan"
        ],
        "successCriteria": "Every attending leader leaves with a written commitment plan for their region and a named central partner."
      },
      "audience": {
        "attendanceRange": "300-350",
        "audienceProfile": "Senior leadership: regional managing directors, functional heads, and their direct reports, drawn from 14 countries.",
        "audienceSegments": ["Regional MDs", "Functional heads", "High-potential directors", "Executive board"],
        "breakdown": [
          { "label": "Executive delegates", "count": 240, "mode": "ONSITE", "planningUses": ["catering", "seating", "accommodation"] },
          { "label": "Executive board and guests", "count": 30, "mode": "ONSITE", "planningUses": ["catering", "seating", "protocol"] },
          { "label": "Speakers and facilitators", "count": 25, "mode": "SUPPORT", "planningUses": ["green room", "travel"] },
          { "label": "Production and event crew", "count": 25, "mode": "SUPPORT", "planningUses": ["crew catering", "access"] }
        ],
        "language": "English, with simultaneous interpretation into French and German for the plenary sessions",
        "demographics": "Average age 44; 41% female; 14 nationalities; 60% travelling internationally."
      },
      "stakeholders": [
        { "role": "Executive sponsor", "name": "Amara Okonjo", "organisation": "Northwind Industries", "involvement": "Owns the agenda and the closing address", "isDecisionMaker": true },
        { "role": "Head of Internal Communications", "name": "Daniel Reyes", "organisation": "Northwind Industries", "involvement": "Owns messaging, comms cascade, and delegate communications", "isDecisionMaker": true },
        { "role": "Global Head of Reward", "name": "Priya Raghunathan", "organisation": "Northwind Industries", "involvement": "Owns the awards categories and recognition segment", "isDecisionMaker": false },
        { "role": "Procurement lead", "name": "Tom Whitfield", "organisation": "Northwind Industries", "involvement": "Approves supplier contracts above GBP 25,000", "isDecisionMaker": true }
      ],
      "venueAndSpaces": {
        "venueName": "The Brewery",
        "venueAddress": "52 Chiswell Street, London EC1Y 4SD, United Kingdom",
        "city": "London",
        "country": "United Kingdom",
        "requiredSpaces": [
          "Plenary hall seating 350 in theatre style",
          "Six breakout rooms for 50 in cabaret style",
          "Networking and catering foyer",
          "Awards dinner room for 320 at rounds of 10",
          "Speaker green room and production office",
          "Quiet room and prayer room"
        ],
        "capacity": "350 theatre / 320 banqueting",
        "isConfirmed": true,
        "accessibilityNotes": "Step-free access throughout; two wheelchair-accessible WCs on the plenary level; hearing loop in the plenary hall."
      },
      "programme": {
        "format": "Three-day residential summit: strategy plenaries, facilitated breakouts, and an awards dinner.",
        "duration": "3 days",
        "startTime": "08:30",
        "endTime": "23:00",
        "sessions": [
          "Day 1 - Opening keynote and the 2027-2030 strategy reveal",
          "Day 1 - Regional performance panels",
          "Day 1 - Welcome reception",
          "Day 2 - Operating model deep dives across six breakout tracks",
          "Day 2 - Cross-region commitment workshop",
          "Day 2 - Awards dinner with live entertainment",
          "Day 3 - Commitment readouts and the closing address"
        ],
        "speakers": [
          "Group CEO - opening keynote",
          "CFO - the investment case",
          "External futurist - industry outlook",
          "Six regional MDs - performance panels",
          "Professional host - awards dinner"
        ],
        "agendaSummary": "Day 1 sets the strategy, day 2 turns it into regional commitments, day 3 makes those commitments public."
      },
      "scope": {
        "inclusions": [
          "Venue hire across all three days including breakout rooms and the dinner room",
          "Full technical production: staging, sound, lighting, projection, and vision mixing",
          "Live streaming of the plenary sessions to non-attending leadership",
          "Simultaneous interpretation into French and German with booths and receivers",
          "Session recording and post-event edited highlights film",
          "All catering: three breakfasts, three lunches, refreshment breaks, a welcome reception, and the awards dinner",
          "Accommodation for 270 delegates across three nights at a partner hotel",
          "Airport transfers and a scheduled hotel-to-venue shuttle",
          "Event branding, wayfinding, stage set design, and digital signage",
          "Delegate registration platform, badging, and on-site check-in staffing",
          "Awards trophy design and fabrication for eight categories",
          "Live entertainment and a professional host for the awards dinner",
          "Delegate welcome gifts and printed programme",
          "On-site event management and production crew",
          "Photography and videography across all three days"
        ],
        "exclusions": [
          "International flights - booked by each delegate through the corporate travel desk",
          "Personal incidental hotel charges",
          "Any spend on the pre-summit executive board retreat, which is budgeted separately",
          "Ongoing post-event internal communications beyond the highlights film"
        ],
        "deliverables": [
          "A run of show signed off two weeks before the summit",
          "A fully branded and technically rehearsed plenary environment",
          "Registration site live 10 weeks before the summit",
          "Delegate joining pack issued 4 weeks before the summit",
          "Awards ceremony with eight fabricated trophies",
          "Edited highlights film delivered within 10 working days after the summit",
          "Post-event delegate survey report"
        ]
      },
      "budget": {
        "total": 485000.0,
        "currency": "GBP",
        "categories": [
          "Venue and production",
          "Catering and hospitality",
          "Accommodation and travel",
          "Content and creative",
          "Delegate management",
          "Recognition and awards"
        ],
        "notes": "Signed off by the CFO as an envelope, not a target. A 10% contingency is expected to sit inside it.",
        "isInclusiveOfVat": false,
        "source": "Client brief, section 7"
      },
      "communications": {
        "internalStrategy": "A three-wave cascade: save-the-date, invitation with agenda, and a joining pack, all issued from the executive sponsor.",
        "externalStrategy": "No external or press communications - this is a closed internal summit.",
        "channels": ["Email", "Intranet", "Delegate mobile app", "Line-manager briefings"],
        "frequency": "Fortnightly from 12 weeks out, weekly from 4 weeks out",
        "hasPreEventComms": true,
        "hasPostEventComms": true
      },
      "registration": {
        "platform": "Client-preferred registration platform, integrated with the delegate app",
        "expectedRegistrations": 320,
        "openingDate": "2026-12-01",
        "closingDate": "2027-02-19",
        "hasWaitlist": true,
        "requiresApproval": true
      },
      "accessibilityAndInclusion": {
        "hasWheelchairAccess": true,
        "hasSignLanguage": false,
        "hasQuietRoom": true,
        "hasPrayerRoom": true,
        "dietaryAccommodation": "Full dietary matrix collected at registration: halal, kosher, vegan, vegetarian, gluten-free, and allergen-specific.",
        "additionalRequirements": "Live captioning on the plenary stream; large-print programmes available on request."
      },
      "catering": {
        "style": "Served breakfasts and lunches, bowl-food reception, and a three-course seated awards dinner.",
        "meals": ["Breakfast x3", "Lunch x3", "Refreshment breaks x6", "Welcome reception", "Awards dinner"],
        "hasDietaryOptions": true,
        "hasAllergenLabelling": true,
        "beverageService": "Soft drinks throughout; wine and a limited bar at the reception and dinner.",
        "requiresExternalCaterer": false
      },
      "accommodation": {
        "roomsRequired": 270,
        "preferredHotel": "A four-star partner hotel within 15 minutes of the venue",
        "checkInDate": "2027-03-14",
        "checkOutDate": "2027-03-17",
        "hasGroupRate": true,
        "requiresBlockBooking": true
      },
      "transportAndLogistics": {
        "requiresAirportTransfers": true,
        "requiresShuttleService": true,
        "requiresParking": true,
        "logisticsNotes": "Scheduled shuttles between the partner hotel and the venue at 07:45, 08:15, and after each evening function. Airport transfers from Heathrow and City on the 14th and returning on the 17th."
      },
      "avProductionAndTechnology": {
        "requiresStage": true,
        "requiresSoundSystem": true,
        "requiresLighting": true,
        "requiresProjection": true,
        "requiresStreaming": true,
        "requiresInterpretation": true,
        "requiresRecording": true,
        "technicalNotes": "Wide-format LED backdrop across the plenary stage, comfort monitors, four-camera vision mix, interpretation booths for two languages, and a delegate voting handset for the commitment session."
      },
      "brandingAndSignage": {
        "requiresEventBranding": true,
        "requiresWayfinding": true,
        "requiresDigitalSignage": true,
        "requiresPrintMaterials": true,
        "requiresSponsorBranding": false,
        "brandingAssets": ["Stage set graphics", "Foyer and entrance branding", "Digital wayfinding screens", "Printed programme", "Delegate badges and lanyards", "Awards dinner table branding"]
      },
      "sustainability": {
        "hasSustainabilityPolicy": true,
        "requiresCarbonReporting": true,
        "hasWasteReductionPlan": true,
        "prefersLocalSuppliers": true,
        "sustainabilityNotes": "Carbon footprint must be reported to the group ESG team within 30 days. No single-use plastics; surplus food redistributed via a local charity partner."
      },
      "complianceAndGovernance": {
        "requiresDataProtection": true,
        "requiresInsurance": true,
        "requiresHealthAndSafety": true,
        "requiresRiskAssessment": true,
        "requiresLicensing": true,
        "requiresAccessibilityCompliance": true,
        "governanceNotes": "Delegate data processed under the group DPA; supplier contracts above GBP 25,000 require procurement sign-off; a TENs licence is needed for the awards dinner bar."
      },
      "assumptions": [
        { "assumption": "Attendance holds at 320 on-site delegates", "basis": "Client headcount supplied in the brief", "needsReview": false },
        { "assumption": "The venue is contracted and the dates are locked", "basis": "Client confirmed the venue is already held", "needsReview": false },
        { "assumption": "Flights sit outside this budget", "basis": "Explicit exclusion in the brief", "needsReview": false }
      ],
      "clarificationQuestions": [],
      "contradictions": [],
      "overallConfidence": 0.91
    }$json$;

    -- Keep the brief's own event name in step with the name being seeded, so a
    -- custom name doesn't produce a document that calls the event something
    -- else. Quotes and backslashes are stripped first — this is a substitution
    -- into a JSON string literal, and either character would break the parse.
    v_brief_json := REPLACE(
        v_brief_json,
        'Northwind Global Leadership Summit 2027',
        REPLACE(REPLACE(v_name, '\', ''), '"', ''));

    -- Raw source evidence for the Brief page. The full structured
    -- Understanding below is what planning uses; this is the client material
    -- that explains where the Understanding came from.
    v_raw_brief_text := 'CLIENT BRIEF - '
        || v_name || E'\n\n'
        || 'Northwind Industries needs a three-day residential leadership summit at The Brewery, London, for 320 senior leaders from 14 countries. '
        || 'The strategic problem is post-acquisition alignment: regional leaders must turn the 2027-2030 strategy into signed local commitments. '
        || 'The approved scope includes strategy plenaries, six facilitated breakout tracks, live interpretation, broadcast recording, full hospitality, accommodation, transport, registration, branding, trophies, entertainment, and a post-event highlights film. '
        || 'Flights and personal hotel incidentals are excluded. The CFO has approved a GBP 485,000 ceiling with a GBP 445,000 target and contingency held inside the envelope.';

    -- ── The Big Idea ────────────────────────────────────────────────────────
    -- The creative blueprint. Only one field matters to the readiness gate:
    -- `status` must read "APPROVED" (see PlanningDashboardSnapshotService's
    -- isBigIdeaApproved, which parses this JSON and checks nothing else). The
    -- rest is filled in so the Concept views have something real to render.
    v_big_idea_json := $json${
      "status": "APPROVED",
      "version": 1,
      "generatedAt": "2026-11-04T09:12:00Z",
      "lockedSections": [],
      "businessObjective": "Convert a centrally-authored 2027-2030 strategy into 14 regional commitments its leaders will personally defend.",
      "businessContext": "Northwind has grown by acquisition and now runs 14 regional businesses on incompatible operating rhythms. The strategy is sound; the alignment is not.",
      "strategicPriority": "One operating model, owned regionally rather than imposed centrally.",
      "primaryAudience": "320 senior leaders across 14 countries, most of whom have never met their functional counterparts in person.",
      "currentAudienceState": "Loyal to their own region, sceptical that central strategy survives contact with local reality.",
      "desiredAudienceState": "Authors of the strategy in their own market, accountable to peers who now have names and faces.",
      "strategicTension": "Leaders are asked to commit to a plan they did not write, in a company that rewards regional autonomy.",
      "audienceInsight": "These leaders do not resist the strategy - they resist being handed one. Give them the pen and the resistance disappears.",
      "singleMindedProposition": "You are not receiving the strategy. You are writing your part of it, in the room, in front of your peers.",
      "bigIdea": "Hand Over The Pen",
      "theme": "Hand Over The Pen",
      "tagline": "Your region. Your commitment. In your words.",
      "keyMessage": "The strategy is only real once every region has written its own line of it.",
      "rationale": "Public, peer-witnessed authorship converts compliance into ownership, and it is the one thing a summit can do that a cascade deck cannot.",
      "organizationalRelevance": "Directly answers the post-acquisition integration problem the board named as the number-one risk to the 2027 plan.",
      "distinctiveness": "Most leadership summits present a strategy. This one refuses to finish writing it until the room does.",
      "audienceTransformation": {
        "thinkBefore": "Head office has decided again.",
        "thinkAfter": "I decided this, and I said so out loud.",
        "feelBefore": "Managed, and slightly braced for it.",
        "feelAfter": "Trusted, and visibly on the hook.",
        "doBefore": "Wait for the deck, then translate it locally in private.",
        "doAfter": "Publish a signed regional commitment plan and name a central partner."
      },
      "experiencePrinciples": [
        { "title": "Nothing arrives finished", "description": "Every strategy artefact reaches the room deliberately incomplete.", "planningImplication": "Plenary content, printed materials, and the stage set must all carry visible blank space to be filled live." },
        { "title": "Say it where peers can hear", "description": "Commitments are made in front of other regions, never privately to head office.", "planningImplication": "Day 3 needs a room configuration built for readouts, with capture and projection of what each region writes." },
        { "title": "Every region is legible", "description": "No region is background to another region's moment.", "planningImplication": "Signage, seating, and the awards structure must give all 14 regions equal visual weight." }
      ],
      "applicationGuide": {
        "openingKeynote": "The CEO presents the strategy with one section conspicuously blank and says so.",
        "agenda": "Day 1 supplies the facts, day 2 the drafting, day 3 the public readout.",
        "workshops": "Six breakout tracks each end with a written regional commitment, not a discussion summary.",
        "networking": "Seat leaders with their central-function counterparts, never with their own region.",
        "awards": "Eight categories recognising cross-region collaboration rather than regional performance alone.",
        "visualDesign": "An unfinished manuscript language - visible margins, handwriting, and space held open.",
        "postEvent": "The highlights film is cut around the commitments, not the keynote.",
        "preEventCommunication": "The invitation asks one question and leaves room for the answer.",
        "arrivalMoment": "Each delegate is handed a pen with their region engraved on it.",
        "leadershipContent": "Executives speak last in every session, never first.",
        "closingMoment": "The blank section of the opening keynote is filled on stage with the room's own words.",
        "clientCommitment": "The executive sponsor must accept publishing every regional commitment unedited."
      },
      "visualDirection": {
        "toneOfVoice": "Direct, unpolished, and confident - the tone of a working draft rather than a corporate announcement.",
        "keyWords": ["Authorship", "Draft", "Commitment", "Margin", "Signature"],
        "visualMetaphors": ["An open manuscript", "A margin annotation", "A signature in progress"],
        "stageDirection": "A wide writable surface across the stage that fills up over three days and is never reset.",
        "thingsToAvoid": ["Corporate stock photography", "Finished-looking infographics", "Podium-only staging", "Regional league tables"],
        "brandGuardrails": "Northwind primary palette only; the handwritten layer is the single expressive element."
      },
      "aiMetadata": {
        "confidenceScore": 88,
        "assumptions": ["The executive sponsor will accept an unfinished keynote", "Regional MDs have authority to commit in the room"],
        "warnings": ["The closing moment fails badly if day 2 drafting overruns"],
        "missingInputs": []
      }
    }$json$;

    -- ── The event ───────────────────────────────────────────────────────────
    -- Mirrors what EventService.createEvent produces: status PLANNING, the
    -- legacy PLANNING phase active, and the CONCEPT stage started. The 5C
    -- stage columns are the source of truth (ADR-014); planning_phase_status
    -- is kept in step only because the legacy column still exists.
    INSERT INTO eventorch.events (
        id, organization_id, name, description, event_type, status, block_propagation,
        venue_name, venue_address, timezone, start_date, end_date,
        attendee_count, planning_budget, planning_currency,
        corporate_client, lead_planner_name, lead_planner_id, planning_deadline,
        created_by, slug, event_code,
        planning_phase_status, coordination_phase_status,
        concept_stage_status, coordination_stage_status, concept_locked_at,
        created_at, updated_at
    ) VALUES (
        v_event_id, v_org_id, v_name,
        'A three-day residential summit bringing 320 senior leaders from 14 countries together to turn the 2027-2030 group strategy into signed regional commitments.',
        'CORPORATE_EVENT', 'PLANNING', 'SOFT',
        'The Brewery', '52 Chiswell Street, London EC1Y 4SD, United Kingdom', 'Europe/London',
        v_start_date, v_end_date,
        320, 485000.00, 'GBP',
        'Northwind Industries', v_owner_name, v_owner_id, v_start_date - INTERVAL '21 days',
        v_owner_id, v_slug, v_event_code,
        'ACTIVE', 'ACTIVE',
        'COMPLETE', 'IN_PROGRESS', NOW(),
        NOW(), NOW()
    );

    -- ── Source brief evidence ───────────────────────────────────────────────
    -- EventDocument powers the clickable document page; BriefDocument powers
    -- the Concept Brief source-version list. They point to the same text so the
    -- seed shows the lifecycle starting before the Understanding exists.
    INSERT INTO eventorch.event_documents (
        id, organization_id, event_id, document_type, filename, content_type,
        size_bytes, storage_key, uploaded_by, extracted_text, created_at, updated_at
    ) VALUES (
        v_event_document_id, v_org_id, v_event_id, 'BRIEF_SOURCE',
        'northwind-global-leadership-summit-brief.txt', 'text/plain',
        LENGTH(v_raw_brief_text), 'seed/' || v_event_id::TEXT || '/brief-source.txt',
        v_owner_id, v_raw_brief_text, NOW(), NOW()
    );

    INSERT INTO eventorch.brief_documents (
        id, event_id, organization_id, version_number, raw_text, source,
        created_by, document_id, created_at
    ) VALUES (
        v_brief_document_id, v_event_id, v_org_id, 1, v_raw_brief_text,
        'UPLOADED', v_owner_id, v_event_document_id, NOW()
    );

    -- ── The plan ────────────────────────────────────────────────────────────
    -- The planning aggregate that hangs off the event. primary_subtype drives
    -- which catalog lane vocabulary the budget estimator and plan generator
    -- draw on, so it is set rather than left null - a null subtype gives the
    -- estimator only the shared base services.
    INSERT INTO eventorch.corporate_event_plans (
        id, event_id, event_name, category, primary_subtype,
        classification_confidence, classification_reason,
        status, event_summary, big_idea_json,
        latest_big_idea_version_number,
        audience_profile, created_by, created_at, updated_at
    ) VALUES (
        v_plan_id, v_event_id, v_name, 'CORPORATE_EVENT', 'LEADERSHIP_SUMMIT',
        0.9200, 'Multi-day senior-leadership strategy summit with an awards dinner - matches the leadership summit pattern.',
        'PLANNING_READY',
        'Three days at The Brewery in London for 320 senior leaders, turning the 2027-2030 group strategy into signed regional commitments.',
        v_big_idea_json,
        1,
        'Senior leadership across 14 countries: regional MDs, functional heads, and high-potential directors.',
        v_owner_id, NOW(), NOW()
    );

    -- The approved Big Idea version. The plan's big_idea_json is the working
    -- copy the gate reads; this row is the immutable approved snapshot the
    -- Concept views diff against to tell "approved" from "edited since".
    INSERT INTO eventorch.big_idea_versions (
        id, plan_id, version_number, snapshot_json, approved_by, approved_at, created_at, updated_at
    ) VALUES (
        v_big_idea_ver, v_plan_id, 1, v_big_idea_json, v_owner_id, NOW(), NOW(), NOW()
    );

    UPDATE eventorch.corporate_event_plans
       SET latest_approved_big_idea_version_id = v_big_idea_ver
     WHERE id = v_plan_id;

    -- ── The confirmed Understanding of the Brief ────────────────────────────
    -- Two rows, matching what BriefUnderstandingService.confirm() writes: the
    -- living document (status CONFIRMED) and the immutable version snapshot it
    -- was confirmed at. confirmed_chapters_json lists all five canonical
    -- chapters, which is what the UI reads to show the document fully reviewed.
    INSERT INTO eventorch.brief_understandings (
        id, plan_id, event_id, current_document_id, status, draft_json,
        latest_version_number, latest_confirmed_version_id,
        confirmed_chapters_json,
        created_by, confirmed_by, confirmed_at, created_at, updated_at
    ) VALUES (
        v_understanding, v_plan_id, v_event_id, v_brief_document_id, 'CONFIRMED', v_brief_json,
        1, NULL,
        '["uob-identity","uob-audience","uob-requirements","uob-constraints","uob-confirmation"]',
        v_owner_id, v_owner_id, NOW(), NOW(), NOW()
    );

    INSERT INTO eventorch.brief_understanding_versions (
        id, understanding_id, source_document_id, version_number, snapshot_json,
        confirmed_by, confirmed_at, created_at, updated_at
    ) VALUES (
        v_version_id, v_understanding, v_brief_document_id, 1, v_brief_json,
        v_owner_id, NOW(), NOW(), NOW()
    );

    -- Set after the version row exists, because of the FK from the document to
    -- its latest confirmed version.
    UPDATE eventorch.brief_understandings
       SET latest_confirmed_version_id = v_version_id
     WHERE id = v_understanding;

    -- ── Planning objectives ─────────────────────────────────────────────────
    -- OBJECTIVES_DEFINED needs at least one; three makes the Concept views
    -- look like a real plan. priority is 1 = highest.
    INSERT INTO eventorch.plan_objectives (
        id, plan_id, sort_order, text, metric, priority, target, measurement_method, created_at, updated_at
    ) VALUES
        (gen_random_uuid(), v_plan_id, 0,
         'Align all 320 attending leaders behind the 2027-2030 growth strategy',
         'Strategy recall', 1, '90% of delegates', 'Exit survey - unprompted recall of the three strategic priorities', NOW(), NOW()),
        (gen_random_uuid(), v_plan_id, 1,
         'Secure a signed regional commitment plan from every regional managing director',
         'Commitment plans', 1, '14 of 14 regions', 'Count of signed plans collected at the day 3 readout', NOW(), NOW()),
        (gen_random_uuid(), v_plan_id, 2,
         'Build working relationships between regional leadership and central functions',
         'Leadership confidence', 2, 'Score of 8.0 or above', 'Post-event leadership pulse survey at 30 days', NOW(), NOW());

    -- ── Concept questions and recorded decisions ────────────────────────────
    -- These rows make the Open Questions page and Concept approval snapshot
    -- show the clarification/decision work that happened during Concept while
    -- still keeping the gate green because both are RESOLVED.
    INSERT INTO eventorch.planning_issue (
        id, event_id, question, reason, severity, status, source,
        expected_answer_type, answer_schema_json, affected_objects_json,
        readiness_weight, resolution_strategy, answer_json,
        applied_patches_json, resolved_by, resolved_at, assigned_to,
        assigned_by, assigned_at, due_date, resolution_mode,
        resolution_item_type, gap_type, field_path, proposed_value,
        created_at, updated_at
    ) VALUES
        (
            v_scope_issue_id, v_event_id,
            'Should international flights sit inside this event budget?',
            'The brief names international delegates but also says travel desk bookings may be separate.',
            'MEDIUM', 'RESOLVED', 'USER_CREATED', 'BOOLEAN_CONFIRMATION',
            '{"type":"boolean","label":"Flights inside event budget?"}',
            '{"references":["budget","transportAndLogistics"]}',
            5, 'CLIENT_DECISION_REQUIRED',
            '{"decision":"Flights are excluded from the event budget and booked through the corporate travel desk."}',
            '[]', v_owner_name, NOW() - INTERVAL '5 days', v_owner_id,
            v_owner_id, NOW() - INTERVAL '8 days', DATE '2026-11-18',
            'ANSWERED', 'CLIENT_DECISION', 'SCOPE', 'scope.exclusions',
            'International flights excluded from the event budget.',
            NOW() - INTERVAL '8 days', NOW() - INTERVAL '5 days'
        ),
        (
            v_budget_issue_id, v_event_id,
            'Is the GBP 485,000 figure a target or a hard ceiling?',
            'The brief says the CFO approved an envelope but does not separate target from ceiling.',
            'HIGH', 'RESOLVED', 'USER_CREATED', 'FREE_TEXT_CONFIRMATION',
            '{"type":"text","label":"Commercial boundary"}',
            '{"references":["budget","commercialGuardrail"]}',
            8, 'CLIENT_DECISION_REQUIRED',
            '{"decision":"Use GBP 445,000 as target and GBP 485,000 as the approved ceiling, with contingency inside the ceiling."}',
            '[]', v_owner_name, NOW() - INTERVAL '4 days', v_owner_id,
            v_owner_id, NOW() - INTERVAL '7 days', DATE '2026-11-19',
            'ANSWERED', 'BUDGET_DECISION', 'BUDGET', 'budget.total',
            'Target GBP 445,000; ceiling GBP 485,000.',
            NOW() - INTERVAL '7 days', NOW() - INTERVAL '4 days'
        );

    -- ── The lead planner ────────────────────────────────────────────────────
    -- Event-scoped routes are guarded by @eventPerms, which resolves through
    -- event_team_members. An ORG_ADMIN passes regardless, but seeding the row
    -- keeps the event's team accurate and matches what createEvent does.
    INSERT INTO eventorch.event_team_members (
        id, event_id, user_id, name, email, role, org_type, layer, event_role, created_at, updated_at
    ) VALUES (
        v_lead_member_id, v_event_id, v_owner_id, v_owner_name, v_owner_email,
        'Lead Planner', 'INTERNAL', 'PLANNING', 'LEAD_PLANNER', NOW(), NOW()
    ),
    (
        v_commercial_member_id, v_event_id, v_reviewer_user_id, 'Maya Okafor', v_reviewer_email,
        'Commercial Lead', 'INTERNAL', 'PLANNING', 'DELIVERY_LEAD', NOW(), NOW()
    ),
    (
        v_production_member_id, v_event_id, NULL, 'Elliot Shaw', 'elliot.shaw@eventorch.example',
        'Production Lead', 'INTERNAL', 'PLANNING', 'DELIVERY_LEAD', NOW(), NOW()
    ),
    (
        v_delegate_member_id, v_event_id, NULL, 'Rina Patel', 'rina.patel@eventorch.example',
        'Delegate Experience Lead', 'INTERNAL', 'PLANNING', 'DELIVERY_LEAD', NOW(), NOW()
    ),
    (
        v_client_member_id, v_event_id, NULL, 'Daniel Reyes', 'daniel.reyes@northwind.example',
        'Client Communications Lead', 'CLIENT', 'PLANNING', 'COLLABORATOR', NOW(), NOW()
    );

    -- ── A client contact ────────────────────────────────────────────────────
    -- The approved Concept snapshot needs a named decision-maker. Seeding the
    -- contact keeps the client approval record and portal-facing data coherent.
    INSERT INTO eventorch.event_client_contacts (
        id, event_id, name, email, role, created_at, updated_at
    ) VALUES (
        v_client_id, v_event_id, 'Amara Okonjo', 'amara.okonjo@northwind.example', 'Executive sponsor', NOW(), NOW()
    );

    -- ── Concept approval commercial guardrail ───────────────────────────────
    -- ADR-020 replaces the detailed Concept budget estimate with a confirmed
    -- commercial boundary: target, ceiling, currency, and assumptions. This is
    -- the authority Coordination starts from; it is not a supplier estimate.
    INSERT INTO eventorch.commercial_guardrails (
        id, event_id, currency, target_amount, ceiling_amount, assumptions,
        status, confirmed_at, version, created_at, updated_at
    ) VALUES (
        v_guardrail_id, v_event_id, 'GBP', 445000.00, 485000.00,
        'Target includes known venue, production, hospitality, delegate management, recognition, and contingency assumptions. Ceiling is the CFO-approved envelope; supplier prices must be governed against it in Coordination.',
        'CONFIRMED', NOW(), 0, NOW(), NOW()
    );

    -- The same client-facing Concept package is frozen into the internal
    -- review and final client approval. Keeping both snapshots identical makes
    -- the lifecycle legible: teammate reviewed the same package the client
    -- later approved.
    v_concept_snapshot_json := json_build_object(
        'eventName', v_name,
        'startDate', v_start_date::TEXT,
        'endDate', v_end_date::TEXT,
        'venueName', 'The Brewery',
        'attendeeCount', 320,
        'bigIdeaTheme', 'Hand Over The Pen',
        'bigIdeaTagline', 'Your region. Your commitment. In your words.',
        'bigIdeaKeyMessage', 'The strategy is only real once every region has written its own line of it.',
        'businessObjective', 'Convert a centrally-authored 2027-2030 strategy into 14 regional commitments its leaders will personally defend.',
        'objectives', json_build_array(
            json_build_object('text', 'Align all 320 attending leaders behind the 2027-2030 growth strategy', 'target', '90% of delegates', 'priority', 1),
            json_build_object('text', 'Secure a signed regional commitment plan from every regional managing director', 'target', '14 of 14 regions', 'priority', 1),
            json_build_object('text', 'Build working relationships between regional leadership and central functions', 'target', 'Score of 8.0 or above', 'priority', 2)
        ),
        'scopeInclusions', json_build_array(
            'Venue, production, interpretation, recording, hospitality, accommodation, transport, registration, branding, awards, entertainment, photography, and videography'
        ),
        'scopeExclusions', json_build_array(
            'International flights', 'Personal hotel incidentals', 'Post-event internal comms beyond the highlights film'
        ),
        'scopeDeliverables', json_build_array(
            'Signed run of show', 'Technically rehearsed plenary environment', 'Registration site', 'Joining pack', 'Awards ceremony', 'Highlights film', 'Delegate survey report'
        ),
        'openQuestionDecisions', json_build_array(
            json_build_object('id', v_scope_issue_id, 'question', 'Should international flights sit inside this event budget?', 'status', 'RESOLVED', 'answerJson', '{"decision":"Flights are excluded."}', 'resolvedBy', v_owner_name),
            json_build_object('id', v_budget_issue_id, 'question', 'Is the GBP 485,000 figure a target or a hard ceiling?', 'status', 'RESOLVED', 'answerJson', '{"decision":"Target GBP 445,000; ceiling GBP 485,000."}', 'resolvedBy', v_owner_name)
        ),
        'commercialGuardrail', json_build_object(
            'currency', 'GBP',
            'targetAmount', 445000.00,
            'ceilingAmount', 485000.00,
            'assumptions', 'Commercial boundary only; executable package allocations and supplier facts are controlled in Coordination.',
            'status', 'CONFIRMED'
        )
    )::TEXT;
    -- The application computes a SHA-256 fingerprint, but this seed must run
    -- on a bare local Postgres without requiring the pgcrypto digest extension.
    -- A deterministic 64-character fingerprint is enough for demo history; the
    -- approved client lock remains the authoritative proof that Concept is
    -- current.
    v_concept_snapshot_hash := md5(v_concept_snapshot_json)
        || md5('eventorch-concept:' || v_concept_snapshot_json);

    -- Internal review is the middle Concept lifecycle step between guardrail
    -- confirmation and client approval. It uses a real reviewer user so the UI
    -- can show who approved the frozen Concept package.
    INSERT INTO concept_internal_reviews (
        id, event_id, requested_by, reviewer_id, status, comment, decided_at,
        snapshot_json, snapshot_hash, created_at, updated_at
    ) VALUES (
        v_review_id, v_event_id, v_owner_id, v_reviewer_user_id, 'APPROVED',
        'Approved for client submission. The guardrail is clear and Coordination can turn this into delivery packages.',
        NOW() - INTERVAL '2 days',
        v_concept_snapshot_json, v_concept_snapshot_hash,
        NOW() - INTERVAL '3 days', NOW() - INTERVAL '2 days'
    );

    -- Client approval is already granted so the event opens as a completed
    -- Concept example, not as another unfinished approval fixture.
    INSERT INTO eventorch.approvals (
        id, event_id, subject_type, subject_id, title, description, status,
        requested_by, token, snapshot_json, recipient_contact_id, recipient_name,
        recipient_email, due_date, expires_at, sent_at, decided_at, decision,
        decision_comment, created_at, updated_at
    ) VALUES (
        v_approval_id, v_event_id, 'EVENT_PLAN', v_plan_id,
        'Approve Northwind Global Leadership Summit 2027 concept',
        'Client approval for the event intent, Big Idea, scope boundaries, and commercial guardrail.',
        'APPROVED',
        v_owner_id, LOWER(REPLACE(v_approval_id::TEXT, '-', '')),
        v_concept_snapshot_json,
        v_client_id, 'Amara Okonjo', 'amara.okonjo@northwind.example',
        CURRENT_DATE + 7, NOW() + INTERVAL '30 days', NOW() - INTERVAL '2 days',
        NOW() - INTERVAL '1 day', 'APPROVED',
        'Approved. Keep contingency visible and escalate any movement above the CFO ceiling before supplier award.',
        NOW() - INTERVAL '2 days', NOW()
    );

    INSERT INTO eventorch.approval_recipients (
        id, approval_id, contact_id, name, email, decision, decision_comment,
        decided_at, is_primary, created_at, updated_at
    ) VALUES (
        gen_random_uuid(), v_approval_id, v_client_id, 'Amara Okonjo',
        'amara.okonjo@northwind.example', 'APPROVED',
        'Approved with the commercial guardrail attached.',
        NOW() - INTERVAL '1 day', TRUE, NOW() - INTERVAL '2 days', NOW()
    );

    -- ── Concept lifecycle activity trail ───────────────────────────────────
    -- Activity makes the demo read as a journey, not just a set of final rows.
    INSERT INTO eventorch.activity_entries (
        id, organization_id, event_id, activity_type, entity_type, entity_id,
        actor_id, summary, details_json, created_at, updated_at
    ) VALUES
        (gen_random_uuid(), v_org_id, v_event_id, 'BRIEF_SOURCE_UPLOADED', 'EVENT_DOCUMENT', v_event_document_id, v_owner_id, 'Client brief uploaded as Concept source evidence', NULL, NOW() - INTERVAL '10 days', NOW() - INTERVAL '10 days'),
        (gen_random_uuid(), v_org_id, v_event_id, 'BRIEF_UNDERSTANDING_CONFIRMED', 'BRIEF_UNDERSTANDING', v_understanding, v_owner_id, 'Brief Understanding confirmed for Concept baseline', NULL, NOW() - INTERVAL '9 days', NOW() - INTERVAL '9 days'),
        (gen_random_uuid(), v_org_id, v_event_id, 'CONCEPT_QUESTION_RESOLVED', 'PLANNING_ISSUE', v_scope_issue_id, v_owner_id, 'Client decision recorded: flights excluded from event budget', NULL, NOW() - INTERVAL '5 days', NOW() - INTERVAL '5 days'),
        (gen_random_uuid(), v_org_id, v_event_id, 'CONCEPT_QUESTION_RESOLVED', 'PLANNING_ISSUE', v_budget_issue_id, v_owner_id, 'Client decision recorded: commercial target and ceiling separated', NULL, NOW() - INTERVAL '4 days', NOW() - INTERVAL '4 days'),
        (gen_random_uuid(), v_org_id, v_event_id, 'COMMERCIAL_GUARDRAIL_CONFIRMED', 'COMMERCIAL_GUARDRAIL', v_guardrail_id, v_owner_id, 'Commercial guardrail confirmed for Concept approval', NULL, NOW() - INTERVAL '4 days', NOW() - INTERVAL '4 days'),
        (gen_random_uuid(), v_org_id, v_event_id, 'CONCEPT_REVIEW_REQUESTED', 'CONCEPT_INTERNAL_REVIEW', v_review_id, v_owner_id, 'Concept sent to Maya Okafor for internal review', NULL, NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days'),
        (gen_random_uuid(), v_org_id, v_event_id, 'CONCEPT_REVIEW_DECIDED', 'CONCEPT_INTERNAL_REVIEW', v_review_id, v_reviewer_user_id, 'Internal review approved the Concept package', NULL, NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days'),
        (gen_random_uuid(), v_org_id, v_event_id, 'CONCEPT_CLIENT_APPROVED', 'APPROVAL', v_approval_id, v_owner_id, 'Client approved the event Concept and commercial guardrail', NULL, NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'),
        (gen_random_uuid(), v_org_id, v_event_id, 'CONCEPT_COMPLETED', 'CONCEPT', v_event_id, v_owner_id, 'Concept stage completed and Coordination opened', NULL, NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day');

    INSERT INTO eventorch.user_notifications (
        id, organization_id, event_id, recipient_id, notification_type, title,
        body, entity_type, entity_id, read_at, created_at, updated_at
    ) VALUES (
        gen_random_uuid(), v_org_id, v_event_id, v_reviewer_user_id,
        'CONCEPT_REVIEW_REQUESTED', 'Concept review requested',
        'You were asked to review "' || v_name || '" before it was sent to the client.',
        'CONCEPT_INTERNAL_REVIEW', v_review_id, NOW() - INTERVAL '2 days',
        NOW() - INTERVAL '3 days', NOW() - INTERVAL '2 days'
    );

    -- ── Coordination commercial backbone ───────────────────────────────────
    -- Coordination now owns executable delivery structure. Packages are the
    -- outcome boundary; services, tasks, deliverables, allocations, and ledger
    -- facts sit beneath packages instead of being reconciled after the fact.
    INSERT INTO eventorch.coordination_plans (
        id, event_id, status, concept_baseline_version, latest_baseline_version,
        activated_at, version, created_at, updated_at
    ) VALUES (
        v_coord_plan_id, v_event_id, 'BASELINED', 1, 1, NOW(), 0, NOW(), NOW()
    );

    INSERT INTO eventorch.commercial_budgets (
        id, event_id, currency, authorised_amount, contingency_amount, status,
        latest_baseline_version, version, created_at, updated_at
    ) VALUES (
        v_budget_id, v_event_id, 'GBP', 485000.00, 35000.00,
        'BASELINED', 1, 0, NOW(), NOW()
    );

    INSERT INTO eventorch.delivery_packages (
        id, coordination_plan_id, event_id, package_code, name, outcome, scope,
        delivery_strategy, lifecycle_status, health, budget_treatment,
        reporting_category, source_type, source_reference, target_start_date,
        target_end_date, accepted_at, closed_at, active, version, created_at, updated_at
    ) VALUES
        (
            v_strategy_pkg_id, v_coord_plan_id, v_event_id, 'PKG-STRAT',
            'Strategy authorship experience',
            'Leaders leave with signed regional commitment plans that they helped write in the room.',
            'Executive narrative, session shape, commitment workshop flow, capture mechanics, and closing readout.',
            'INTERNAL', 'ACTIVE', 'ON_TRACK', 'INTERNAL_RESOURCE',
            'Content and governance', 'APPROVED_SCOPE', 'Brief scope: strategy plenaries and commitment workshops',
            DATE '2026-11-15', DATE '2027-03-17', NULL, NULL, TRUE, 0, NOW(), NOW()
        ),
        (
            v_production_pkg_id, v_coord_plan_id, v_event_id, 'PKG-PROD',
            'Plenary production and broadcast',
            'A fully branded, technically rehearsed plenary environment with live stream, recording, interpretation, and stage capture.',
            'Stage, AV, lighting, LED backdrop, cameras, stream, interpretation booths, rehearsals, and show calling.',
            'HYBRID', 'READY', 'ON_TRACK', 'CONTROLLED_BUDGET',
            'Venue and production', 'APPROVED_SCOPE', 'Brief scope: AV production and technology',
            DATE '2027-03-13', DATE '2027-03-17', NULL, NULL, TRUE, 0, NOW(), NOW()
        ),
        (
            v_hospitality_pkg_id, v_coord_plan_id, v_event_id, 'PKG-HOSP',
            'Hospitality, accommodation, and movement',
            'Delegates are fed, housed, transferred, and moved between hotel and venue without breaking the summit rhythm.',
            'Catering, dietary matrix, hotel block, airport transfers, venue shuttles, parking, and logistics notes.',
            'EXTERNAL', 'PLANNED', 'AT_RISK', 'CONTROLLED_BUDGET',
            'Hospitality and travel', 'APPROVED_SCOPE', 'Brief scope: catering, accommodation, transport',
            DATE '2026-12-01', DATE '2027-03-17', NULL, NULL, TRUE, 0, NOW(), NOW()
        ),
        (
            v_delegate_pkg_id, v_coord_plan_id, v_event_id, 'PKG-DELEG',
            'Delegate registration and joining experience',
            'Delegates receive a clear invitation journey, registration flow, badge, joining pack, and on-site check-in experience.',
            'Registration platform, approval workflow, waitlist, app content, badges, joining pack, check-in staffing, and accessibility data capture.',
            'HYBRID', 'ACTIVE', 'ON_TRACK', 'CONTROLLED_BUDGET',
            'Delegate management', 'APPROVED_SCOPE', 'Brief scope: registration and communications',
            DATE '2026-11-20', DATE '2027-03-17', NULL, NULL, TRUE, 0, NOW(), NOW()
        ),
        (
            v_awards_pkg_id, v_coord_plan_id, v_event_id, 'PKG-AWARD',
            'Recognition and awards dinner moment',
            'The awards dinner visibly rewards cross-region collaboration and lands as the emotional high point of the summit.',
            'Awards categories, trophies, host, entertainment, dinner flow, visual identity, photography, and winner protocol.',
            'HYBRID', 'PLANNED', 'ON_TRACK', 'CONTROLLED_BUDGET',
            'Recognition and awards', 'APPROVED_SCOPE', 'Brief scope: awards ceremony and recognition',
            DATE '2026-12-10', DATE '2027-03-16', NULL, NULL, TRUE, 0, NOW(), NOW()
        );

    INSERT INTO eventorch.package_assignments (
        id, delivery_package_id, team_member_id, assignment_role, active,
        assigned_at, ended_at, created_at, updated_at
    ) VALUES
        (gen_random_uuid(), v_strategy_pkg_id, v_lead_member_id, 'ACCOUNTABLE', TRUE, NOW(), NULL, NOW(), NOW()),
        (gen_random_uuid(), v_strategy_pkg_id, v_client_member_id, 'REVIEWER', TRUE, NOW(), NULL, NOW(), NOW()),
        (gen_random_uuid(), v_production_pkg_id, v_production_member_id, 'ACCOUNTABLE', TRUE, NOW(), NULL, NOW(), NOW()),
        (gen_random_uuid(), v_production_pkg_id, v_commercial_member_id, 'REVIEWER', TRUE, NOW(), NULL, NOW(), NOW()),
        (gen_random_uuid(), v_hospitality_pkg_id, v_delegate_member_id, 'ACCOUNTABLE', TRUE, NOW(), NULL, NOW(), NOW()),
        (gen_random_uuid(), v_delegate_pkg_id, v_delegate_member_id, 'ACCOUNTABLE', TRUE, NOW(), NULL, NOW(), NOW()),
        (gen_random_uuid(), v_awards_pkg_id, v_lead_member_id, 'ACCOUNTABLE', TRUE, NOW(), NULL, NOW(), NOW()),
        (gen_random_uuid(), v_awards_pkg_id, v_client_member_id, 'CONTRIBUTOR', TRUE, NOW(), NULL, NOW(), NOW());

    INSERT INTO eventorch.package_allocations (
        id, commercial_budget_id, delivery_package_id, label, funding_treatment,
        amount, notes, active, version, created_at, updated_at
    ) VALUES
        (v_strategy_alloc_id, v_budget_id, v_strategy_pkg_id, 'Internal content and commitment design capacity', 'INTERNAL_RESOURCE', 35000.00, 'Internal planning effort shown explicitly but not treated as supplier spend.', TRUE, 0, NOW(), NOW()),
        (v_production_alloc_id, v_budget_id, v_production_pkg_id, 'Production, broadcast, and interpretation allocation', 'CONTROLLED_BUDGET', 165000.00, 'Controlled supplier budget for AV, staging, streaming, recording, and interpretation.', TRUE, 0, NOW(), NOW()),
        (v_hospitality_alloc_id, v_budget_id, v_hospitality_pkg_id, 'Hospitality, rooms, and movement allocation', 'CONTROLLED_BUDGET', 132000.00, 'Controlled supplier budget for catering, hotel block, transfers, and shuttles.', TRUE, 0, NOW(), NOW()),
        (v_delegate_alloc_id, v_budget_id, v_delegate_pkg_id, 'Delegate registration and joining experience allocation', 'CONTROLLED_BUDGET', 65000.00, 'Controlled budget for registration platform, badges, joining pack, and check-in operations.', TRUE, 0, NOW(), NOW()),
        (v_awards_alloc_id, v_budget_id, v_awards_pkg_id, 'Awards dinner, trophies, host, and entertainment allocation', 'CONTROLLED_BUDGET', 46000.00, 'Controlled supplier budget for the recognition moment.', TRUE, 0, NOW(), NOW());

    INSERT INTO eventorch.service_engagements (
        id, delivery_package_id, name, brief, lifecycle_status, provider_id,
        selected_proposal_id, target_delivery_date, accepted_at, closed_at,
        active, version, created_at, updated_at
    ) VALUES
        (v_av_service_id, v_production_pkg_id, 'AV production and interpretation partner', 'Source one partner to deliver stage, LED backdrop, sound, lighting, cameras, streaming, recording, interpretation booths, and show calling.', 'CONTRACTED', NULL, NULL, DATE '2027-03-13', NULL, NULL, TRUE, 0, NOW(), NOW()),
        (v_catering_service_id, v_hospitality_pkg_id, 'Catering and dietary operations provider', 'Confirm breakfasts, lunches, breaks, welcome reception, awards dinner service, and dietary labelling using the registration dietary matrix.', 'QUOTES_RECEIVED', NULL, NULL, DATE '2027-03-15', NULL, NULL, TRUE, 0, NOW(), NOW()),
        (v_accommodation_service_id, v_hospitality_pkg_id, 'Hotel block and delegate transport provider', 'Hold 270 rooms, airport-transfer schedule, hotel-to-venue shuttle, parking plan, and traveller helpdesk cover.', 'SOURCING', NULL, NULL, DATE '2027-03-14', NULL, NULL, TRUE, 0, NOW(), NOW()),
        (v_registration_service_id, v_delegate_pkg_id, 'Registration platform and on-site check-in provider', 'Configure registration, approval workflow, waitlist, badge data, joining-pack exports, and on-site scanning support.', 'BRIEF_READY', NULL, NULL, DATE '2026-12-01', NULL, NULL, TRUE, 0, NOW(), NOW()),
        (v_awards_service_id, v_awards_pkg_id, 'Awards trophies, host, and entertainment supplier', 'Produce eight trophies, book the professional host and entertainment, and coordinate run-of-show cues with dinner service.', 'AWARDED', NULL, NULL, DATE '2027-03-16', NULL, NULL, TRUE, 0, NOW(), NOW());

    INSERT INTO eventorch.package_deliverables (
        id, delivery_package_id, service_engagement_id, name, description,
        acceptance_criteria, status, owner_team_member_id, due_date,
        accepted_by, accepted_at, version, created_at, updated_at
    ) VALUES
        (gen_random_uuid(), v_strategy_pkg_id, NULL, 'Regional commitment workshop design', 'Facilitation structure and capture template for the six breakout tracks.', 'Each track has a facilitation guide, capture template, and named output owner approved by the executive sponsor.', 'ACCEPTED', v_lead_member_id, DATE '2027-01-31', v_owner_id, NOW() - INTERVAL '3 days', 0, NOW(), NOW()),
        (gen_random_uuid(), v_production_pkg_id, v_av_service_id, 'Technical production plan', 'Supplier-owned technical drawing, kit list, crew schedule, and rehearsal plan.', 'Plan covers staging, LED, sound, lighting, cameras, interpretation, stream, recording, access times, and rehearsal responsibilities.', 'SUBMITTED', v_production_member_id, DATE '2027-02-17', NULL, NULL, 0, NOW(), NOW()),
        (gen_random_uuid(), v_hospitality_pkg_id, v_catering_service_id, 'Dietary and menu matrix', 'Catering matrix linked to the registration dietary profile.', 'Every dietary requirement is acknowledged, allergen labelling is confirmed, and dinner service timings match the awards run of show.', 'CHANGES_REQUIRED', v_delegate_member_id, DATE '2027-02-10', NULL, NULL, 0, NOW(), NOW()),
        (gen_random_uuid(), v_hospitality_pkg_id, v_accommodation_service_id, 'Hotel and transfer movement plan', 'Rooming list, airport transfer slots, shuttle timetable, and escalation contacts.', '270 rooms held, all travel windows covered, and venue arrival pattern protects the 08:30 opening.', 'DEFINED', v_delegate_member_id, DATE '2027-02-24', NULL, NULL, 0, NOW(), NOW()),
        (gen_random_uuid(), v_delegate_pkg_id, v_registration_service_id, 'Registration site and joining pack', 'Live registration site, invitation text, joining pack, badging fields, and accessibility capture.', 'Registration opens on 2026-12-01, captures approval status, dietary needs, accessibility needs, and exports badge data cleanly.', 'IN_PROGRESS', v_delegate_member_id, DATE '2026-12-01', NULL, NULL, 0, NOW(), NOW()),
        (gen_random_uuid(), v_awards_pkg_id, v_awards_service_id, 'Awards dinner production pack', 'Dinner run of show, trophy proof, winner protocol, host notes, and entertainment cues.', 'All eight categories have approved trophy proofs, winner handling is discreet, and entertainment cues are signed off with production.', 'DEFINED', v_lead_member_id, DATE '2027-02-21', NULL, NULL, 0, NOW(), NOW());

    INSERT INTO eventorch.work_items (
        id, organization_id, event_id, conversation_id, context_type, context_id,
        parent_context_type, parent_context_id, parent_context_key, item_type,
        source_type, suggested_owner_role, stage, title, description, status,
        priority, assigned_to, reported_by, due_date, completed_at, created_at, updated_at
    ) VALUES
        (gen_random_uuid(), v_org_id, v_event_id, NULL, 'DELIVERY_PACKAGE_TASK', gen_random_uuid(), 'DELIVERY_PACKAGE', v_strategy_pkg_id, NULL, 'TASK', 'SEEDED_DEMO', 'Lead Planner', 'COORDINATION', 'Translate the Big Idea into the workshop capture template', 'Human planning work: prepare the capture mechanic that lets regional leaders write their commitments in the room.', 'COMPLETED', 'HIGH', v_owner_id, v_owner_id, DATE '2027-01-24', NOW() - INTERVAL '4 days', NOW(), NOW()),
        (gen_random_uuid(), v_org_id, v_event_id, NULL, 'DELIVERY_PACKAGE_TASK', gen_random_uuid(), 'DELIVERY_PACKAGE', v_production_pkg_id, NULL, 'TASK', 'SEEDED_DEMO', 'Production Lead', 'COORDINATION', 'Review supplier technical plan against the room hold', 'Human planning work: check supplier assumptions before accepting the production deliverable.', 'IN_PROGRESS', 'HIGH', v_owner_id, v_owner_id, DATE '2027-02-18', NULL, NOW(), NOW()),
        (gen_random_uuid(), v_org_id, v_event_id, NULL, 'DELIVERY_PACKAGE_TASK', gen_random_uuid(), 'DELIVERY_PACKAGE', v_hospitality_pkg_id, NULL, 'TASK', 'SEEDED_DEMO', 'Delegate Experience Lead', 'COORDINATION', 'Resolve catering dietary changes with client comms', 'Human planning work: the service has quotes, but the deliverable still needs dietary correction before acceptance.', 'OPEN', 'HIGH', NULL, v_owner_id, DATE '2027-02-12', NULL, NOW(), NOW()),
        (gen_random_uuid(), v_org_id, v_event_id, NULL, 'DELIVERY_PACKAGE_TASK', gen_random_uuid(), 'DELIVERY_PACKAGE', v_delegate_pkg_id, NULL, 'TASK', 'SEEDED_DEMO', 'Delegate Experience Lead', 'COORDINATION', 'Confirm registration approval rules with Northwind', 'Human planning work: agree who can approve registrations before the platform goes live.', 'OPEN', 'MEDIUM', NULL, v_owner_id, DATE '2026-11-27', NULL, NOW(), NOW()),
        (gen_random_uuid(), v_org_id, v_event_id, NULL, 'DELIVERY_PACKAGE_TASK', gen_random_uuid(), 'DELIVERY_PACKAGE', v_awards_pkg_id, NULL, 'TASK', 'SEEDED_DEMO', 'Lead Planner', 'COORDINATION', 'Collect final awards category wording from Reward', 'Human planning work: close the client content input before supplier trophy proofing.', 'OPEN', 'MEDIUM', v_owner_id, v_owner_id, DATE '2027-01-15', NULL, NOW(), NOW());

    INSERT INTO eventorch.commercial_ledger_entries (
        id, commercial_budget_id, delivery_package_id, package_allocation_id,
        service_engagement_id, parent_entry_id, supersedes_entry_id, entry_type,
        status, amount, currency, reference, description, effective_date,
        created_by, approved_by, approved_at, created_at, updated_at
    ) VALUES
        (gen_random_uuid(), v_budget_id, v_strategy_pkg_id, v_strategy_alloc_id, NULL, NULL, NULL, 'PACKAGE_ESTIMATE', 'APPROVED', 35000.00, 'GBP', 'INT-STRAT-001', 'Internal planning capacity reserved for strategy authorship workshops.', DATE '2026-11-15', v_owner_id, v_owner_id, NOW(), NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, v_production_pkg_id, v_production_alloc_id, v_av_service_id, NULL, NULL, 'PACKAGE_ESTIMATE', 'APPROVED', 158000.00, 'GBP', 'PKG-PROD-EST', 'Planner estimate for production, broadcast, and interpretation.', DATE '2026-11-18', v_owner_id, v_owner_id, NOW(), NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, v_production_pkg_id, v_production_alloc_id, v_av_service_id, NULL, NULL, 'SUPPLIER_QUOTE', 'APPROVED', 161750.00, 'GBP', 'AV-Q-24091', 'Preferred supplier quote including interpretation booths and four-camera recording.', DATE '2026-12-04', v_owner_id, v_owner_id, NOW(), NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, v_production_pkg_id, v_production_alloc_id, v_av_service_id, NULL, NULL, 'COMMITMENT', 'POSTED', 161750.00, 'GBP', 'PO-AV-1044', 'Purchase order issued after production supplier award.', DATE '2026-12-08', v_owner_id, v_owner_id, NOW(), NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, v_production_pkg_id, v_production_alloc_id, v_av_service_id, NULL, NULL, 'INVOICE', 'POSTED', 48525.00, 'GBP', 'AV-INV-1044-1', 'Thirty percent production deposit invoice.', DATE '2026-12-12', v_owner_id, v_owner_id, NOW(), NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, v_production_pkg_id, v_production_alloc_id, v_av_service_id, NULL, NULL, 'PAYMENT', 'POSTED', 48525.00, 'GBP', 'PAY-AV-1044-1', 'Deposit payment released against approved invoice.', DATE '2026-12-18', v_owner_id, v_owner_id, NOW(), NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, v_hospitality_pkg_id, v_hospitality_alloc_id, v_catering_service_id, NULL, NULL, 'SUPPLIER_QUOTE', 'PENDING_APPROVAL', 87500.00, 'GBP', 'CAT-Q-5502', 'Catering quote returned, pending menu and dietary correction.', DATE '2026-12-06', v_owner_id, NULL, NULL, NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, v_hospitality_pkg_id, v_hospitality_alloc_id, v_accommodation_service_id, NULL, NULL, 'PACKAGE_ESTIMATE', 'APPROVED', 43000.00, 'GBP', 'HOTEL-XFER-EST', 'Hotel block and transport allowance pending sourced proposal.', DATE '2026-12-01', v_owner_id, v_owner_id, NOW(), NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, v_delegate_pkg_id, v_delegate_alloc_id, v_registration_service_id, NULL, NULL, 'PACKAGE_ESTIMATE', 'APPROVED', 61000.00, 'GBP', 'DELEGATE-EST', 'Registration platform, check-in support, badges, and joining pack allowance.', DATE '2026-11-22', v_owner_id, v_owner_id, NOW(), NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, v_awards_pkg_id, v_awards_alloc_id, v_awards_service_id, NULL, NULL, 'SUPPLIER_QUOTE', 'APPROVED', 44200.00, 'GBP', 'AWD-Q-781', 'Trophies, host, entertainment, and show-cue support quote.', DATE '2026-12-09', v_owner_id, v_owner_id, NOW(), NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, v_awards_pkg_id, v_awards_alloc_id, v_awards_service_id, NULL, NULL, 'COMMITMENT', 'APPROVED', 44200.00, 'GBP', 'AWD-AWARD-PENDING-PO', 'Supplier award approved; purchase order not yet posted.', DATE '2026-12-10', v_owner_id, v_owner_id, NOW(), NOW(), NOW());

    INSERT INTO eventorch.commercial_baseline_versions (
        id, coordination_plan_id, commercial_budget_id, version_number,
        snapshot_json, approval_id, baselined_by, baselined_at, created_at, updated_at
    ) VALUES (
        v_baseline_id, v_coord_plan_id, v_budget_id, 1,
        json_build_object(
            'baselineVersion', 1,
            'source', 'seed-concept-ready-event.sql',
            'conceptGuardrail', json_build_object(
                'currency', 'GBP',
                'targetAmount', 445000.00,
                'ceilingAmount', 485000.00
            ),
            'commercialBudget', json_build_object(
                'authorisedAmount', 485000.00,
                'contingencyAmount', 35000.00,
                'controlledAllocations', 408000.00,
                'internalResourceAllocation', 35000.00
            ),
            'packages', json_build_array(
                json_build_object('code', 'PKG-STRAT', 'strategy', 'INTERNAL', 'treatment', 'INTERNAL_RESOURCE'),
                json_build_object('code', 'PKG-PROD', 'strategy', 'HYBRID', 'treatment', 'CONTROLLED_BUDGET'),
                json_build_object('code', 'PKG-HOSP', 'strategy', 'EXTERNAL', 'treatment', 'CONTROLLED_BUDGET'),
                json_build_object('code', 'PKG-DELEG', 'strategy', 'HYBRID', 'treatment', 'CONTROLLED_BUDGET'),
                json_build_object('code', 'PKG-AWARD', 'strategy', 'HYBRID', 'treatment', 'CONTROLLED_BUDGET')
            )
        )::TEXT,
        v_approval_id, v_owner_id, NOW(), NOW(), NOW()
    );

    -- Hand the identifiers back out to psql for the closing report. Same GUC
    -- trick as on the way in, in the other direction.
    PERFORM set_config('seed.result_id', v_event_id::TEXT, false);
    PERFORM set_config('seed.result_slug', v_slug, false);
    PERFORM set_config('seed.result_code', v_event_code, false);
    PERFORM set_config('seed.result_owner', v_owner_name || ' <' || v_owner_email || '>', false);
END
$seed$;

-- ── Report ──────────────────────────────────────────────────────────────────
-- \gset pulls the columns into psql variables so \echo can lay the summary out
-- as plain lines instead of a table with borders.
SELECT current_setting('seed.result_id')                                        AS seeded_id,
       current_setting('seed.result_slug')                                      AS seeded_slug,
       current_setting('seed.result_code')                                      AS seeded_code,
       current_setting('seed.event_name')                                       AS seeded_name,
       current_setting('seed.result_owner')                                     AS seeded_owner,
       current_setting('seed.frontend_origin')
           || '/events/' || current_setting('seed.result_slug')
           || '/concept/approval'                                               AS concept_url,
       current_setting('seed.frontend_origin')
           || '/events/' || current_setting('seed.result_slug')
           || '/coordination/master-plan'                                       AS coordination_url
\gset

\echo ''
\echo 'Seeded  ' :seeded_name
\echo '  id    ' :seeded_id
\echo '  slug  ' :seeded_slug
\echo '  code  ' :seeded_code
\echo '  owner ' :seeded_owner
\echo ''
\echo 'Concept baseline: complete'
\echo '  [x] Source brief archived'
\echo '  [x] Brief Understanding confirmed'
\echo '  [x] Concept decisions resolved'
\echo '  [x] Big Idea approved'
\echo '  [x] Commercial guardrail confirmed'
\echo '  [x] Internal review approved'
\echo '  [x] Client concept approval granted'
\echo ''
\echo 'Coordination demo data:'
\echo '  [x] 5 delivery packages'
\echo '  [x] package owners and reviewers'
\echo '  [x] allocations, ledger entries, service engagements, deliverables, and tasks'
\echo ''
\echo 'Open Concept:     ' :concept_url
\echo 'Open Coordination:' :coordination_url
\echo ''
