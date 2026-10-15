-- A deterministic, planner-approved Concept estimate. Coordination derives
-- its service scope from these approved lines; a commercial guardrail alone
-- does not satisfy that dependency.
SELECT set_config('seed.event_id', :'event_id', false) \gset
SELECT set_config('seed.owner_id', :'owner_id', false) \gset

DO $$
DECLARE
    v_event_id UUID := current_setting('seed.event_id')::UUID;
    v_owner_id UUID := current_setting('seed.owner_id')::UUID;
    v_plan_id UUID;
    v_estimate_id UUID := gen_random_uuid();
    v_version_id UUID := gen_random_uuid();
    v_document JSONB;
BEGIN
    SELECT id INTO v_plan_id FROM eventorch.corporate_event_plans
     WHERE event_id = v_event_id ORDER BY created_at DESC LIMIT 1;
    IF v_plan_id IS NULL THEN
        RAISE EXCEPTION 'No plan exists for event %', v_event_id;
    END IF;
    IF EXISTS (SELECT 1 FROM eventorch.budget_estimates WHERE plan_id = v_plan_id) THEN
        IF NOT EXISTS (SELECT 1 FROM eventorch.budget_estimates
                        WHERE plan_id = v_plan_id AND status = 'APPROVED'
                          AND latest_approved_version_id IS NOT NULL) THEN
            RAISE EXCEPTION 'Existing cost estimate for event % is not approved', v_event_id;
        END IF;
        RETURN;
    END IF;

    v_document := jsonb_build_object(
        'draft', jsonb_build_object(
            'currency', 'GBP',
            'overallConfidence', 'HIGH',
            'assumptions', jsonb_build_array(
                '320 onsite delegates for three days',
                'The Brewery is available for the agreed access windows',
                'Flights and personal hotel incidentals are excluded'
            ),
            'factorsConsidered', jsonb_build_array(
                'London venue and production costs',
                'Two interpretation channels and broadcast recording',
                'Delegate catering and accessible guest services'
            ),
            'uncatalogued', '[]'::jsonb,
            'lines', jsonb_build_array(
                jsonb_build_object('label','AV Production','scopeReference','Plenaries, six breakout tracks, interpretation and recording','capabilityType','VENUE_AND_PRODUCTION','estimatedAmount',135000,'rationale','Multi-room staging, technical crew, livestream and post-production','confidence','HIGH','justifyingSection','scope'),
                jsonb_build_object('label','Managed Registration','scopeReference','320 leaders from 14 countries','capabilityType','GUEST_MANAGEMENT','estimatedAmount',52000,'rationale','Invitations, delegate data, badging and onsite check-in','confidence','HIGH','justifyingSection','audience'),
                jsonb_build_object('label','Catering Service','scopeReference','Three-day hospitality and awards dinner','capabilityType','HOSPITALITY_AND_TRAVEL','estimatedAmount',88000,'rationale','Meals, breaks, dietary handling and dinner service','confidence','MEDIUM','justifyingSection','scope'),
                jsonb_build_object('label','Trophy Fabrication','scopeReference','Awards dinner and recognition moment','capabilityType','PROGRAMME_AND_EXPERIENCE','estimatedAmount',24000,'rationale','Award design, fabrication and ceremony support','confidence','MEDIUM','justifyingSection','scope'),
                jsonb_build_object('label','Branding, Print and Signage Production','scopeReference','Summit identity, wayfinding and delegate assets','capabilityType','MARKETING_AND_COMMS','estimatedAmount',56000,'rationale','Environmental branding, signage, print and digital assets','confidence','MEDIUM','justifyingSection','scope'),
                jsonb_build_object('label','Event Insurance and Compliance Advisory','scopeReference','Risk, licensing and accessible delivery','capabilityType','RISK_AND_COMPLIANCE','estimatedAmount',20000,'rationale','Cover, risk review and regulatory checks','confidence','MEDIUM','justifyingSection','venueAndSpaces'),
                jsonb_build_object('label','Venue Hire','scopeReference','The Brewery, London, 16–18 March 2027','capabilityType','VENUE_AND_PRODUCTION','estimatedAmount',110000,'rationale','Venue hire, access windows and operational support','confidence','HIGH','justifyingSection','venueAndSpaces')
            )
        ),
        'analysis', jsonb_build_object(
            'givenBudget',485000,'estimatedTotal',485000,'variance',0,
            'variancePercent',0,'status','ON_TARGET','currency','GBP',
            'breakdown','[]'::jsonb,'overallConfidence','HIGH',
            'factorsConsidered',jsonb_build_array('Scope and capacity','London supplier costs')
        )
    );

    INSERT INTO eventorch.budget_estimates (
        id, plan_id, event_id, status, draft_json, given_budget_snapshot,
        latest_version_number, latest_approved_version_id, generated_by,
        approved_by, source_uob_updated_at, contingency_rate, version,
        created_at, updated_at
    ) VALUES (
        v_estimate_id, v_plan_id, v_event_id, 'APPROVED', v_document::text,
        485000, 1, v_version_id, v_owner_id, v_owner_id,
        (SELECT updated_at FROM eventorch.brief_understandings WHERE plan_id = v_plan_id),
        0, 0, NOW(), NOW()
    );

    INSERT INTO eventorch.budget_estimate_versions (
        id, estimate_id, version_number, snapshot_json, given_budget_snapshot,
        approved_by, approved_at, created_at, updated_at
    ) VALUES (
        v_version_id, v_estimate_id, 1, v_document::text, 485000,
        v_owner_id, NOW(), NOW(), NOW()
    );
END $$;
