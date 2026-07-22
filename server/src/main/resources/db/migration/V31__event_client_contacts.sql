ALTER TABLE eventorch.events
    ADD COLUMN IF NOT EXISTS client_contacts_json TEXT;
