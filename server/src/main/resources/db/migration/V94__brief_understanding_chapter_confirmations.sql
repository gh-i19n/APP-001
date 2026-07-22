-- Per-chapter confirmation for the Brief Understanding (UOB refactor
-- phase 2 slice B): the planner confirms the document chapter by chapter;
-- the document confirms itself when every chapter is confirmed. Editing a
-- section unconfirms its chapter.
ALTER TABLE eventorch.brief_understandings
    ADD COLUMN IF NOT EXISTS confirmed_chapters_json TEXT;
