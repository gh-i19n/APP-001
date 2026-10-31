package org.i19n.eventorch.modules.event.intake.infrastructure;

import org.i19n.eventorch.modules.event.intake.application.port.BriefAttemptStore;
import org.i19n.eventorch.modules.event.intake.application.BriefIdentityChoice;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.modules.identity.domain.OrgClaims;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import java.util.*;

@Repository
@RequiredArgsConstructor
public class BriefAttemptPersistence implements BriefAttemptStore {
    private final JdbcTemplate jdbc;
    private final MembershipService memberships;
    private final EventTeamMemberRepository team;
    private static final RowMapper<Attempt> ROW = (r, n) -> new Attempt(
        r.getObject("id",UUID.class),r.getObject("event_id",UUID.class),r.getObject("organization_id",UUID.class),
        r.getObject("actor_id",UUID.class),r.getObject("document_id",UUID.class),r.getObject("idempotency_key",UUID.class),
        r.getString("source_hash"),r.getString("expected_revision"),r.getString("status"),r.getString("error_code"),
        r.getString("message"),r.getString("candidate_json"),
        r.getString("identity_choice") == null ? null : BriefIdentityChoice.valueOf(r.getString("identity_choice")),
        r.getTimestamp("created_at").toInstant());
    public void lockEvent(UUID id, UUID org) {
        var ids = jdbc.queryForList("SELECT id FROM eventorch.events WHERE id=? AND organization_id=? FOR UPDATE", UUID.class,id,org);
        if (ids.isEmpty()) throw new NoSuchElementException("Event not found.");
        jdbc.queryForList("SELECT id FROM eventorch.brief_understandings WHERE event_id=? FOR UPDATE",UUID.class,id);
    }
    public String revision(UUID id) {
        // Include draft, review and event state so concurrent review, edit or lock invalidates publication.
        return jdbc.queryForObject("""
            SELECT md5(row_to_json(e)::text || coalesce((SELECT row_to_json(u)::text
            FROM eventorch.brief_understandings u WHERE u.event_id=e.id LIMIT 1),'') || coalesce((SELECT row_to_json(p)::text FROM eventorch.corporate_event_plans p WHERE p.event_id=e.id ORDER BY p.created_at DESC LIMIT 1),''))
            FROM eventorch.events e WHERE e.id=?
            """, String.class,id);
    }
    public Optional<Attempt> byKey(UUID event, UUID key) {
        return jdbc.query("SELECT * FROM eventorch.brief_intake_attempts WHERE event_id=? AND idempotency_key=?",ROW,event,key).stream().findFirst();
    }
    public Optional<Attempt> find(UUID id) { return jdbc.query("SELECT * FROM eventorch.brief_intake_attempts WHERE id=?",ROW,id).stream().findFirst(); }
    public Optional<Attempt> latest(UUID id) { return jdbc.query("SELECT * FROM eventorch.brief_intake_attempts WHERE event_id=? ORDER BY created_at DESC LIMIT 1",ROW,id).stream().findFirst(); }
    public Optional<Source> source(UUID id, UUID event) {
        return jdbc.query("""
            SELECT b.id,b.raw_text,b.document_id,d.filename,d.storage_key,b.source_notes FROM eventorch.brief_documents b
            LEFT JOIN eventorch.event_documents d ON b.document_id=d.id WHERE b.id=? AND b.event_id=?
            """, (r,n)->new Source(r.getObject("id",UUID.class),r.getString("raw_text"),r.getObject("document_id",UUID.class),r.getString("filename"),r.getString("storage_key"),r.getString("source_notes")),id,event).stream().findFirst();
    }
    public Optional<UUID> latestSource(UUID event) {
        return jdbc.queryForList("SELECT id FROM eventorch.brief_documents WHERE event_id=? ORDER BY version_number DESC LIMIT 1",UUID.class,event).stream().findFirst();
    }
    public Attempt receive(UUID event,UUID org,UUID actor,UUID key,String hash,String revision,String notes,UUID file,UUID existing,BriefIdentityChoice identityChoice) {
        UUID doc = existing == null ? UUID.randomUUID() : existing;
        if (existing == null) jdbc.update("""
            INSERT INTO eventorch.brief_documents(id,event_id,organization_id,version_number,raw_text,source,created_by,document_id,created_at,updated_at)
            VALUES(?,?,?,(SELECT coalesce(max(version_number),0)+1 FROM eventorch.brief_documents WHERE event_id=?),?,?,?,?,now(),now())
            """,doc,event,org,event,notes,file == null ? "PASTED" : "UPLOADED",actor,file);
        if (existing == null && file != null) jdbc.update("UPDATE eventorch.brief_documents SET text_ready=false,source_notes=? WHERE id=?",notes,doc);
        UUID id = UUID.randomUUID();
        jdbc.update("""
            INSERT INTO eventorch.brief_intake_attempts(id,event_id,organization_id,actor_id,document_id,idempotency_key,source_hash,expected_revision,status,identity_choice)
            VALUES(?,?,?,?,?,?,?,?,'RECEIVED',?)
            """,id,event,org,actor,doc,key,hash,revision,identityChoice == null ? null : identityChoice.name());
        return find(id).orElseThrow();
    }
    @Transactional
    public Optional<Attempt> claim() {
        jdbc.update("""
            UPDATE eventorch.brief_intake_attempts SET status='FAILED_RETRYABLE',error_code='INTERRUPTED',
            message='Analysis was interrupted. Your source is saved; retry to continue.',updated_at=now()
            WHERE status IN ('READING','ANALYZING','VALIDATING') AND lease_until<now()
            """);
        return jdbc.query("""
            WITH next AS (SELECT id FROM eventorch.brief_intake_attempts WHERE status='RECEIVED'
              ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1)
            UPDATE eventorch.brief_intake_attempts a SET status=CASE WHEN EXISTS(SELECT 1 FROM eventorch.brief_documents d WHERE d.id=a.document_id AND d.source='GENERATED') THEN 'VALIDATING' ELSE 'READING' END,lease_until=now()+interval '25 minutes',updated_at=now()
            FROM next WHERE a.id=next.id RETURNING a.*
            """,ROW).stream().findFirst();
    }
    public void stage(UUID id,String status,String provider,String model) { jdbc.update("UPDATE eventorch.brief_intake_attempts SET status=?,provider=?,model=?,updated_at=now() WHERE id=? AND status IN ('READING','ANALYZING','VALIDATING')",status,provider,model,id); }
    public void candidate(UUID id,String json) { jdbc.update("UPDATE eventorch.brief_intake_attempts SET candidate_json=?,updated_at=now() WHERE id=?",json,id); }
    public void finish(UUID id,String status,String code,String message) { jdbc.update("UPDATE eventorch.brief_intake_attempts SET status=?,error_code=?,message=?,lease_until=null,updated_at=now() WHERE id=? AND status IN ('READING','ANALYZING','VALIDATING')",status,code,message,id); }
    public boolean textReady(UUID id) { return Boolean.TRUE.equals(jdbc.queryForObject("SELECT text_ready FROM eventorch.brief_documents WHERE id=?",Boolean.class,id)); }
    public void saveText(UUID doc,String text,String title) { jdbc.update("UPDATE eventorch.brief_documents SET raw_text=?,document_title=?,text_ready=true,updated_at=now() WHERE id=?",text,title,doc); }
    public Optional<String> authoringSnapshot(UUID doc) {
        return jdbc.query("SELECT authoring_snapshot FROM eventorch.brief_documents WHERE id=? AND source='GENERATED'",
            (r,n) -> r.getString("authoring_snapshot"), doc).stream().filter(Objects::nonNull).findFirst();
    }
    public void attachAuthoringSnapshot(UUID doc, String json, int revision, String text) {
        jdbc.update("UPDATE eventorch.brief_documents SET source='GENERATED',authoring_snapshot=?,authoring_revision=?,raw_text=?,text_ready=true WHERE id=?", json, revision, text, doc);
    }
    public boolean actorCanPublish(Attempt a) {
        if (!memberships.isMember(a.actorId(),a.organizationId())) return false;
        if (memberships.hasClaim(a.actorId(),a.organizationId(),OrgClaims.OrgClaim.EVENTS_MANAGE_ALL)) return true;
        return team.findByUserIdAndEventId(a.actorId(),a.eventId()).map(m->m.getEventRole()==EventRole.LEAD_PLANNER).orElse(false);
    }
}
