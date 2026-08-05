-- Deterministic Concept foundation for a real event that was already created
-- through EventService. The shell script around this file owns lifecycle calls;
-- this file only supplies stable demo facts that would otherwise require live
-- AI extraction/generation.

SELECT set_config('seed.event_id', :'event_id', false) \gset
SELECT set_config('seed.owner_id', :'owner_id', false) \gset
SELECT set_config('seed.reviewer_id', :'reviewer_id', false) \gset
SELECT set_config('seed.event_name', :'event_name', false) \gset

DO $$
DECLARE
    v_event_id UUID := current_setting('seed.event_id')::UUID;
    v_owner_id UUID := current_setting('seed.owner_id')::UUID;
    v_reviewer_id UUID := current_setting('seed.reviewer_id')::UUID;
    v_name TEXT := current_setting('seed.event_name');
    v_plan_id UUID;
    v_document_id UUID := gen_random_uuid();
    v_understanding_id UUID := gen_random_uuid();
    v_understanding_version_id UUID := gen_random_uuid();
    v_big_idea_version_id UUID := gen_random_uuid();
    v_budget_id UUID := gen_random_uuid();
    v_brief TEXT;
    v_uob JSONB;
    v_big_idea JSONB;
BEGIN
    SELECT id INTO v_plan_id
      FROM eventorch.corporate_event_plans
     WHERE event_id = v_event_id
     ORDER BY created_at DESC
     LIMIT 1;

    IF v_plan_id IS NULL THEN
        RAISE EXCEPTION 'No CorporateEventPlan exists for event %; create the event through /api/v1/events first.', v_event_id;
    END IF;

    v_brief := 'CLIENT BRIEF - ' || v_name || E'\n\n'
        || 'Northwind Industries needs a three-day residential leadership summit at The Brewery, London, for 320 senior leaders from 14 countries. '
        || 'The strategic problem is post-acquisition alignment: regional leaders must turn the 2027-2030 strategy into signed local commitments. '
        || 'Approved scope includes strategy plenaries, facilitated breakout tracks, live interpretation, broadcast recording, hospitality, accommodation, transport, registration, branding, trophies, entertainment, and a post-event highlights film. '
        || 'Flights and personal hotel incidentals are excluded. The CFO has approved a GBP 485,000 ceiling with a GBP 445,000 target.';

    v_uob := jsonb_build_object(
        'eventIdentity', jsonb_build_object(
            'eventName', v_name,
            'eventType', 'CORPORATE_EVENT',
            'dates', jsonb_build_array('2027-03-16', '2027-03-18'),
            'timezone', 'Europe/London'
        ),
        'audience', jsonb_build_object(
            'attendanceRange', '320 on-site delegates',
            'onsitePlanningCount', 320,
            'onlinePlanningCount', 0,
            'totalReach', 320,
            'language', 'English with two interpretation channels',
            'audienceProfile', 'Senior leaders from 14 countries: regional managing directors, functional heads, and high-potential directors.',
            'audienceSegments', jsonb_build_array('Regional MDs', 'Functional heads', 'Executive sponsors')
        ),
        'venueAndSpaces', jsonb_build_object(
            'venueName', 'The Brewery',
            'venueAddress', '52 Chiswell Street, London EC1Y 4SD, United Kingdom',
            'city', 'London',
            'country', 'United Kingdom',
            'requiredSpaces', jsonb_build_array('Main plenary', 'Six breakout rooms', 'Awards dinner space', 'Registration foyer'),
            'capacity', '320 delegates plus production crew',
            'isConfirmed', true,
            'accessibilityNotes', 'Step-free guest journey and quiet room required.'
        ),
        'budget', jsonb_build_object(
            'currency', 'GBP',
            'total', 485000,
            'target', 445000,
            'categories', jsonb_build_array('Production', 'Registration', 'Hospitality', 'Experience', 'Marketing', 'Risk'),
            'notes', 'Concept-stage guardrail only; detailed supplier commitments are built during Coordination.',
            'isInclusiveOfVat', false,
            'source', 'Client CFO guardrail'
        ),
        'scope', jsonb_build_object(
            'inclusions', jsonb_build_array(
                'Strategy plenaries and executive keynotes',
                'Six facilitated breakout tracks',
                'Delegate registration and communications',
                'Accommodation, hospitality, and ground transport',
                'Awards dinner, trophies, entertainment, and highlights film'
            ),
            'exclusions', jsonb_build_array('Delegate flights', 'Personal hotel incidentals'),
            'deliverables', jsonb_build_array(
                'Confirmed programme architecture',
                'Signed regional commitment plans',
                'Production and broadcast plan',
                'Guest management and hospitality plan',
                'Post-event highlights film'
            )
        ),
        'stakeholders', jsonb_build_array(
            jsonb_build_object('role', 'Executive sponsor', 'name', 'Amara Quinn', 'organisation', 'Northwind Industries', 'involvement', 'Approves the concept and owns the CEO narrative.', 'isDecisionMaker', true),
            jsonb_build_object('role', 'Commercial approver', 'name', 'Binary Art', 'organisation', 'Northwind Industries', 'involvement', 'Approves the client-facing concept and commercial guardrail.', 'isDecisionMaker', true),
            jsonb_build_object('role', 'Regional MD council', 'name', 'Regional leadership group', 'organisation', 'Northwind Industries', 'involvement', 'Authors the commitment plans during the summit.', 'isDecisionMaker', false)
        ),
        'assumptions', jsonb_build_array(
            jsonb_build_object('assumption', 'Attendance holds at 320 on-site delegates', 'basis', 'Client headcount supplied in the brief', 'needsReview', false),
            jsonb_build_object('assumption', 'The venue is held for both dates', 'basis', 'Client supplied the venue and dates', 'needsReview', false)
        ),
        'clarificationQuestions', jsonb_build_array(),
        'contradictions', jsonb_build_array(),
        'overallConfidence', 0.91
    );

    v_big_idea := jsonb_build_object(
        'status', 'APPROVED',
        'version', 1,
        'bigIdea', 'Hand Over The Pen',
        'theme', 'Hand Over The Pen',
        'tagline', 'Your region. Your commitment. In your words.',
        'businessObjective', 'Convert a centrally-authored 2027-2030 strategy into 14 regional commitments its leaders will personally defend.',
        'audienceInsight', 'These leaders do not resist the strategy; they resist being handed one. Give them the pen and the resistance disappears.',
        'singleMindedProposition', 'You are not receiving the strategy. You are writing your part of it, in the room, in front of your peers.',
        'experiencePrinciples', jsonb_build_array(
            jsonb_build_object('title', 'Nothing arrives finished', 'description', 'Every strategy artefact reaches the room deliberately incomplete.'),
            jsonb_build_object('title', 'Say it where peers can hear', 'description', 'Commitments are made in front of other regions, never privately.'),
            jsonb_build_object('title', 'Every region is legible', 'description', 'All 14 regions receive equal visual weight.')
        )
    );

    UPDATE eventorch.events
       SET name = v_name,
           description = 'A three-day residential leadership summit where 320 senior leaders turn the 2027-2030 strategy into signed regional commitments.',
           event_type = 'CORPORATE_EVENT',
           venue_name = 'The Brewery',
           venue_address = '52 Chiswell Street, London EC1Y 4SD, United Kingdom',
           timezone = 'Europe/London',
           start_date = DATE '2027-03-16',
           end_date = DATE '2027-03-18',
           attendee_count = 320,
           planning_budget = 485000.00,
           planning_currency = 'GBP',
           corporate_client = 'Northwind Industries',
           lead_planner_name = 'Kingsley Ifijeh',
           lead_planner_id = v_owner_id,
           updated_at = NOW()
     WHERE id = v_event_id;

    INSERT INTO eventorch.brief_documents (
        id, event_id, organization_id, version_number, raw_text, source, created_by, created_at
    )
    SELECT v_document_id, e.id, e.organization_id, 1, v_brief, 'PASTED', v_owner_id, NOW()
      FROM eventorch.events e
     WHERE e.id = v_event_id;

    UPDATE eventorch.corporate_event_plans
       SET event_name = v_name,
           category = 'CORPORATE_EVENT',
           primary_subtype = 'LEADERSHIP_SUMMIT',
           classification_confidence = 0.92,
           classification_reason = 'Seeded from a complete leadership summit brief.',
           status = 'NEEDS_PLANNER_REVIEW',
           event_summary = 'Three days at The Brewery in London for 320 senior leaders, turning the 2027-2030 group strategy into signed regional commitments.',
           audience_profile = 'Senior leadership across 14 countries.',
           audience_segments_json = '["Regional MDs","Functional heads","Executive sponsors"]',
           big_idea_json = v_big_idea::TEXT,
           latest_big_idea_version_number = 1,
           updated_at = NOW()
     WHERE id = v_plan_id;

    INSERT INTO eventorch.big_idea_versions (
        id, plan_id, version_number, snapshot_json, approved_by, approved_at, created_at, updated_at
    ) VALUES (
        v_big_idea_version_id, v_plan_id, 1, v_big_idea::TEXT, v_owner_id, NOW(), NOW(), NOW()
    );

    UPDATE eventorch.corporate_event_plans
       SET latest_approved_big_idea_version_id = v_big_idea_version_id
     WHERE id = v_plan_id;

    INSERT INTO eventorch.brief_understandings (
        id, plan_id, event_id, current_document_id, status, draft_json,
        latest_version_number, latest_confirmed_version_id, confirmed_chapters_json,
        created_by, confirmed_by, confirmed_at, created_at, updated_at
    ) VALUES (
        v_understanding_id, v_plan_id, v_event_id, v_document_id, 'CONFIRMED', v_uob::TEXT,
        1, NULL,
        '["uob-identity","uob-audience","uob-requirements","uob-constraints","uob-confirmation"]',
        v_owner_id, v_owner_id, NOW(), NOW(), NOW()
    )
    ON CONFLICT (plan_id) DO UPDATE
       SET current_document_id = EXCLUDED.current_document_id,
           status = 'CONFIRMED',
           draft_json = EXCLUDED.draft_json,
           latest_version_number = 1,
           confirmed_chapters_json = EXCLUDED.confirmed_chapters_json,
           confirmed_by = v_owner_id,
           confirmed_at = NOW(),
           updated_at = NOW()
       RETURNING id INTO v_understanding_id;

    INSERT INTO eventorch.brief_understanding_versions (
        id, understanding_id, source_document_id, version_number, snapshot_json,
        confirmed_by, confirmed_at, created_at, updated_at
    ) VALUES (
        v_understanding_version_id, v_understanding_id, v_document_id, 1, v_uob::TEXT,
        v_owner_id, NOW(), NOW(), NOW()
    )
    ON CONFLICT (understanding_id, version_number) DO UPDATE
       SET source_document_id = EXCLUDED.source_document_id,
           snapshot_json = EXCLUDED.snapshot_json,
           confirmed_by = v_owner_id,
           confirmed_at = NOW(),
           updated_at = NOW()
       RETURNING id INTO v_understanding_version_id;

    UPDATE eventorch.brief_understandings
       SET latest_confirmed_version_id = v_understanding_version_id
     WHERE id = v_understanding_id;

    DELETE FROM eventorch.plan_objectives WHERE plan_id = v_plan_id;
    INSERT INTO eventorch.plan_objectives (
        id, plan_id, sort_order, text, metric, priority, target, measurement_method, created_at, updated_at
    ) VALUES
        (gen_random_uuid(), v_plan_id, 0, 'Align all 320 attending leaders behind the 2027-2030 growth strategy', 'Strategy recall', 1, '90% of delegates', 'Exit survey', NOW(), NOW()),
        (gen_random_uuid(), v_plan_id, 1, 'Secure a signed regional commitment plan from every regional managing director', 'Commitment plans', 1, '14 of 14 regions', 'Day 3 readout capture', NOW(), NOW()),
        (gen_random_uuid(), v_plan_id, 2, 'Build working relationships between regional leadership and central functions', 'Leadership confidence', 2, '8.0+ confidence score', '30-day pulse survey', NOW(), NOW());

    DELETE FROM eventorch.planning_issue
     WHERE event_id = v_event_id
       AND status IN ('OPEN', 'REOPENED', 'ESCALATED');

    INSERT INTO eventorch.event_budgets (
        id, event_id, total_amount, currency, status, notes, created_at, updated_at
    ) VALUES (
        v_budget_id, v_event_id, 485000.00, 'GBP', 'DRAFT',
        'Imported from the approved Concept guardrail for Coordination planning.',
        NOW(), NOW()
    )
    ON CONFLICT (event_id) DO UPDATE
       SET total_amount = EXCLUDED.total_amount,
           currency = EXCLUDED.currency,
           status = 'DRAFT',
           notes = EXCLUDED.notes,
           updated_at = NOW()
       RETURNING id INTO v_budget_id;

    DELETE FROM eventorch.budget_lines WHERE event_budget_id = v_budget_id;
    INSERT INTO eventorch.budget_lines (
        id, event_budget_id, label, category, capability_type, allocated_amount,
        sort_order, notes, source_estimate_ref, created_at, updated_at
    ) VALUES
        (gen_random_uuid(), v_budget_id, 'AV Production', 'PRODUCTION', 'VENUE_AND_PRODUCTION', 135000.00, 10, 'Stage, AV, interpretation, recording, and livestream support.', 'av-production', NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, 'Managed Registration', 'REGISTRATION', 'GUEST_MANAGEMENT', 52000.00, 20, 'Registration system, delegate comms, badging, and onsite check-in.', 'registration', NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, 'Catering Service', 'HOSPITALITY', 'HOSPITALITY_AND_TRAVEL', 88000.00, 30, 'Meals, breaks, dietary handling, and awards dinner catering.', 'catering', NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, 'Trophy Fabrication', 'EXPERIENCE', 'PROGRAMME_AND_EXPERIENCE', 24000.00, 40, 'Trophies and awards moment physical production.', 'trophy-fabrication', NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, 'Branding, Print & Signage Production', 'MARKETING', 'MARKETING_AND_COMMS', 56000.00, 50, 'Environmental branding, digital signage, print, and delegate identity assets.', 'branding-signage', NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, 'Event Insurance & Compliance Advisory', 'RISK', 'RISK_AND_COMPLIANCE', 20000.00, 60, 'Risk assessment, insurance checks, accessibility, licensing, and contingency.', 'insurance-compliance', NOW(), NOW()),
        (gen_random_uuid(), v_budget_id, 'Venue Hire', 'VENUE', 'VENUE_AND_PRODUCTION', 110000.00, 70, 'The Brewery hire, access windows, and operational venue support.', 'venue', NOW(), NOW());

    INSERT INTO eventorch.activity_entries (
        id, organization_id, event_id, activity_type, entity_type, entity_id,
        actor_id, summary, details_json, created_at, updated_at
    )
    SELECT gen_random_uuid(), e.organization_id, e.id, 'REAL_LIFECYCLE_SEED_FOUNDATION',
           'CONCEPT', e.id, v_owner_id,
           'Concept foundation seeded for real lifecycle demo',
           jsonb_build_object('reviewerId', v_reviewer_id, 'script', 'seed-concept-ready-event.sh')::TEXT,
           NOW(), NOW()
      FROM eventorch.events e
     WHERE e.id = v_event_id;
END $$;
