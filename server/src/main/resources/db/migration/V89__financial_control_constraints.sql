ALTER TABLE financial_records
    ADD CONSTRAINT fk_financial_records_service_requirement
        FOREIGN KEY (service_requirement_id)
        REFERENCES service_requirements(id)
        ON DELETE SET NULL;

ALTER TABLE financial_records
    ADD CONSTRAINT fk_financial_records_proposal
        FOREIGN KEY (proposal_id)
        REFERENCES proposals(id)
        ON DELETE SET NULL;
