-- These records belong to their parent approval or plan. Retain only the
-- event deletion audit when an event and its operational data are removed.

ALTER TABLE eventorch.approval_recipients
    DROP CONSTRAINT approval_recipients_approval_id_fkey,
    ADD CONSTRAINT approval_recipients_approval_id_fkey
        FOREIGN KEY (approval_id)
        REFERENCES eventorch.approvals (id)
        ON DELETE CASCADE;

ALTER TABLE eventorch.big_idea_versions
    DROP CONSTRAINT big_idea_versions_plan_id_fkey,
    ADD CONSTRAINT big_idea_versions_plan_id_fkey
        FOREIGN KEY (plan_id)
        REFERENCES eventorch.corporate_event_plans (id)
        ON DELETE CASCADE;

ALTER TABLE eventorch.plan_objectives_drafts
    DROP CONSTRAINT plan_objectives_drafts_plan_id_fkey,
    ADD CONSTRAINT plan_objectives_drafts_plan_id_fkey
        FOREIGN KEY (plan_id)
        REFERENCES eventorch.corporate_event_plans (id)
        ON DELETE CASCADE;
