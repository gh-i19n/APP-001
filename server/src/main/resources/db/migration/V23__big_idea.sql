-- Store the AI-generated Big Idea for a plan as serialised JSON.
-- Nullable: not every plan will have one, and it can be regenerated.

ALTER TABLE eventorch.corporate_event_plans
    ADD COLUMN big_idea_json TEXT;
