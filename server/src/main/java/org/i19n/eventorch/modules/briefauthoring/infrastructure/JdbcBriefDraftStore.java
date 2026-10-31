package org.i19n.eventorch.modules.briefauthoring.infrastructure;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.briefauthoring.application.BriefDraftProblem;
import org.i19n.eventorch.modules.briefauthoring.application.port.BriefDraftStore;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import static org.i19n.eventorch.modules.briefauthoring.application.BriefDraftProblem.Code.*;

@Repository
@RequiredArgsConstructor
public class JdbcBriefDraftStore implements BriefDraftStore {
    private final JdbcTemplate jdbc;
    private static final RowMapper<Draft> DRAFT = (r, n) -> new Draft(r.getObject("id", UUID.class),
        r.getString("session_hash"), r.getString("intent"), r.getString("lifecycle"), r.getInt("revision"),
        r.getTimestamp("expires_at").toInstant(), r.getString("input_hash"));
    private static final RowMapper<Attempt> ATTEMPT = (r, n) -> new Attempt(r.getObject("id", UUID.class),
        r.getObject("draft_id", UUID.class), r.getString("session_hash"), r.getObject("request_key", UUID.class),
        r.getString("request_hash"), r.getInt("base_revision"), r.getString("instruction"), r.getString("status"),
        r.getString("candidate_json"), r.getBoolean("applied"), r.getString("error_code"), r.getString("message"));
    private static final RowMapper<Revision> REVISION = (r, n) -> new Revision(r.getInt("revision"), r.getString("content_json"), r.getTimestamp("created_at").toInstant());

    public void bootstrap(String hash, String client) {
        quotaLock();
        int count = jdbc.queryForObject("SELECT count(*) FROM eventorch.brief_draft_sessions WHERE client_hash=? AND created_at>now()-interval '1 day'", Integer.class, client);
        int global = jdbc.queryForObject("SELECT count(*) FROM eventorch.brief_draft_sessions WHERE created_at>now()-interval '1 day'", Integer.class);
        if (count >= 100 || global >= 2000) throw new BriefDraftProblem(RATE_LIMITED, "Too many draft sessions. Please try again later.");
        jdbc.update("INSERT INTO eventorch.brief_draft_sessions(token_hash,client_hash) VALUES(?,?)", hash, client);
    }
    public void requireSession(String hash) {
        if (hash == null || !Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM eventorch.brief_draft_sessions WHERE token_hash=? AND expires_at>now())", Boolean.class, hash)))
            throw new BriefDraftProblem(SESSION_EXPIRED, "This browser's draft session has expired. Start a new brief or use an exported copy.");
    }
    private void quotaLock() { jdbc.queryForList("SELECT pg_advisory_xact_lock(179001)"); }
    public void lockSession(String hash) {
        if (jdbc.queryForList("SELECT token_hash FROM eventorch.brief_draft_sessions WHERE token_hash=? AND expires_at>now() FOR UPDATE", String.class, hash).isEmpty())
            throw new BriefDraftProblem(SESSION_EXPIRED, "This browser's draft session has expired. Start a new brief.");
    }
    public void lockQuota(String hash, int sessionLimit, int globalLimit) {
        quotaLock();
        requireSession(hash);
        for (String bucket : List.of("session:" + hash, "global")) {
            jdbc.update("INSERT INTO eventorch.brief_authoring_usage(bucket,usage_day) VALUES(?,CURRENT_DATE) ON CONFLICT DO NOTHING", bucket);
            int used = jdbc.queryForObject("SELECT attempts FROM eventorch.brief_authoring_usage WHERE bucket=? AND usage_day=CURRENT_DATE FOR UPDATE", Integer.class, bucket);
            if (used >= (bucket.equals("global") ? globalLimit : sessionLimit))
                throw new BriefDraftProblem(RATE_LIMITED, "The daily brief generation limit has been reached. You can keep editing or download your brief; try generation again tomorrow.");
            jdbc.update("UPDATE eventorch.brief_authoring_usage SET attempts=attempts+1 WHERE bucket=? AND usage_day=CURRENT_DATE", bucket);
        }
    }
    public void limitExport(String hash) {
        quotaLock(); requireSession(hash);
        for (String bucket : List.of("export:" + hash, "export:global")) {
            jdbc.update("INSERT INTO eventorch.brief_authoring_usage(bucket,usage_day) VALUES(?,CURRENT_DATE) ON CONFLICT DO NOTHING", bucket);
            int used = jdbc.queryForObject("SELECT attempts FROM eventorch.brief_authoring_usage WHERE bucket=? AND usage_day=CURRENT_DATE FOR UPDATE", Integer.class, bucket);
            if (used >= (bucket.equals("export:global") ? 1000 : 100)) throw new BriefDraftProblem(RATE_LIMITED, "The daily export limit has been reached. Your saved brief is still available; try again tomorrow.");
            jdbc.update("UPDATE eventorch.brief_authoring_usage SET attempts=attempts+1 WHERE bucket=? AND usage_day=CURRENT_DATE", bucket);
        }
    }
    public Optional<Draft> byCreationKey(String session, UUID key) {
        return jdbc.query("SELECT * FROM eventorch.brief_drafts WHERE session_hash=? AND creation_key=?", DRAFT, session, key).stream().findFirst();
    }
    public Draft insert(String session, UUID key, String hash, String intent) {
        quotaLock();
        for (String bucket : List.of("draft:" + session, "draft:global")) {
            jdbc.update("INSERT INTO eventorch.brief_authoring_usage(bucket,usage_day) VALUES(?,CURRENT_DATE) ON CONFLICT DO NOTHING", bucket);
            int used = jdbc.queryForObject("SELECT attempts FROM eventorch.brief_authoring_usage WHERE bucket=? AND usage_day=CURRENT_DATE FOR UPDATE", Integer.class, bucket);
            if (used >= (bucket.equals("draft:global") ? 200 : 20)) throw new BriefDraftProblem(RATE_LIMITED, "The daily new-brief limit has been reached. You can keep working on a saved brief; try again tomorrow.");
            jdbc.update("UPDATE eventorch.brief_authoring_usage SET attempts=attempts+1 WHERE bucket=? AND usage_day=CURRENT_DATE", bucket);
        }
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO eventorch.brief_drafts(id,session_hash,creation_key,input_hash,intent,expires_at) SELECT ?,token_hash,?,?,?,least(expires_at,now()+interval '7 days') FROM eventorch.brief_draft_sessions WHERE token_hash=?",
            id, key, hash, intent, session);
        return find(id, false).orElseThrow();
    }
    public Optional<Draft> find(UUID id, boolean lock) {
        return jdbc.query("SELECT * FROM eventorch.brief_drafts WHERE id=?" + (lock ? " FOR UPDATE" : ""), DRAFT, id).stream().findFirst();
    }
    public Optional<Revision> revision(UUID id, int revision) {
        return jdbc.query("SELECT * FROM eventorch.brief_draft_revisions WHERE draft_id=? AND revision=?", REVISION, id, revision).stream().findFirst();
    }
    public List<Revision> revisions(UUID id) {
        return jdbc.query("SELECT * FROM eventorch.brief_draft_revisions WHERE draft_id=? ORDER BY revision DESC LIMIT 100", REVISION, id);
    }
    public void saveRevision(UUID id, int expected, String json) {
        if (expected >= 100) throw new BriefDraftProblem(RATE_LIMITED, "This draft has reached 100 saved revisions. Download it and start a new draft to continue editing.");
        if (jdbc.update("UPDATE eventorch.brief_drafts SET revision=revision+1 WHERE id=? AND revision=? AND lifecycle='ACTIVE' AND expires_at>now()", id, expected) != 1)
            throw new BriefDraftProblem(CONFLICT, "This brief has changed. Reload the saved revision before applying your changes.");
        jdbc.update("INSERT INTO eventorch.brief_draft_revisions(draft_id,revision,content_json) VALUES(?,?,?)", id, expected + 1, json);
    }
    public Optional<Attempt> byKey(UUID id, UUID key) {
        return jdbc.query("SELECT * FROM eventorch.brief_draft_attempts WHERE draft_id=? AND request_key=?", ATTEMPT, id, key).stream().findFirst();
    }
    public Optional<Attempt> latestAttempt(UUID id) {
        return jdbc.query("SELECT * FROM eventorch.brief_draft_attempts WHERE draft_id=? ORDER BY created_at DESC LIMIT 1", ATTEMPT, id).stream().findFirst();
    }
    public Optional<Attempt> attempt(UUID draft, UUID attempt) {
        return jdbc.query("SELECT * FROM eventorch.brief_draft_attempts WHERE draft_id=? AND id=?", ATTEMPT, draft, attempt).stream().findFirst();
    }
    public Attempt enqueue(UUID id, String session, UUID key, String hash, int base, String instruction) {
        if (latestAttempt(id).filter(Attempt::active).isPresent()) throw new BriefDraftProblem(CONFLICT, "Generation is already running for this brief.");
        UUID attempt = UUID.randomUUID();
        jdbc.update("INSERT INTO eventorch.brief_draft_attempts(id,draft_id,session_hash,request_key,request_hash,base_revision,instruction) VALUES(?,?,?,?,?,?,?)",
            attempt, id, session, key, hash, base, instruction);
        return attempt(id, attempt).orElseThrow();
    }
    @Transactional
    public Optional<Attempt> claim() {
        quotaLock();
        jdbc.update("UPDATE eventorch.brief_draft_attempts SET status='FAILED_RETRYABLE',error_code='INTERRUPTED',message='Generation was interrupted. Your saved brief is safe; try again.',updated_at=now() WHERE status IN ('RUNNING','VALIDATING') AND lease_until<now()");
        if (jdbc.queryForObject("SELECT count(*) FROM eventorch.brief_draft_attempts WHERE status IN ('RUNNING','VALIDATING')", Integer.class) >= 2) return Optional.empty();
        return jdbc.query("""
            WITH next AS (SELECT a.id FROM eventorch.brief_draft_attempts a JOIN eventorch.brief_drafts d ON d.id=a.draft_id
              WHERE a.status='QUEUED' AND d.lifecycle='ACTIVE' AND d.expires_at>now()
              ORDER BY a.created_at FOR UPDATE OF a SKIP LOCKED LIMIT 1)
            UPDATE eventorch.brief_draft_attempts a SET status='RUNNING',lease_until=now()+interval '3 minutes',updated_at=now()
            FROM next WHERE a.id=next.id RETURNING a.*
            """, ATTEMPT).stream().findFirst();
    }
    public void stage(UUID id, String provider, String model) {
        jdbc.update("UPDATE eventorch.brief_draft_attempts SET status='VALIDATING',provider=?,model=?,updated_at=now() WHERE id=? AND status='RUNNING'", provider, model, id);
    }
    public void finish(UUID id, String status, String candidate, String code, String message, boolean applied) {
        jdbc.update("UPDATE eventorch.brief_draft_attempts SET status=?,candidate_json=?,error_code=?,message=?,applied=?,lease_until=null,updated_at=now() WHERE id=? AND status IN ('RUNNING','VALIDATING')",
            status, candidate, code, message, applied, id);
    }
    public void cancel(UUID draft, UUID attempt) {
        jdbc.update("UPDATE eventorch.brief_draft_attempts SET status='CANCELLED',message='Generation cancelled. Your last saved revision is unchanged.',candidate_json=null,updated_at=now() WHERE draft_id=? AND id=? AND status IN ('QUEUED','RUNNING','VALIDATING')", draft, attempt);
    }
    public void markApplied(UUID attempt) { jdbc.update("UPDATE eventorch.brief_draft_attempts SET applied=true WHERE id=? AND status='SUCCEEDED'", attempt); }
    public void dismiss(UUID draft, UUID attempt) {
        jdbc.update("UPDATE eventorch.brief_draft_attempts SET candidate_json=null,message='Refinement dismissed. Your saved brief is unchanged.' WHERE draft_id=? AND id=? AND status='SUCCEEDED' AND applied=false", draft, attempt);
    }
    public void delete(UUID id) {
        jdbc.update("UPDATE eventorch.brief_drafts SET lifecycle='DELETED',intent='Deleted brief' WHERE id=? AND lifecycle='ACTIVE'", id);
        jdbc.update("UPDATE eventorch.brief_draft_attempts SET status='CANCELLED',instruction='',candidate_json=null WHERE draft_id=? AND status IN ('QUEUED','RUNNING','VALIDATING')", id);
        jdbc.update("DELETE FROM eventorch.brief_draft_revisions WHERE draft_id=?", id);
    }
    public Optional<Conversion> conversion(UUID id) {
        return jdbc.query("SELECT * FROM eventorch.brief_draft_conversions WHERE draft_id=?", (r,n) -> new Conversion(id,r.getInt("revision"),r.getObject("organization_id",UUID.class),r.getObject("actor_id",UUID.class),r.getObject("request_key",UUID.class),r.getObject("event_id",UUID.class),r.getObject("document_id",UUID.class),r.getObject("attempt_id",UUID.class)), id).stream().findFirst();
    }
    public void convert(Conversion c) {
        jdbc.update("INSERT INTO eventorch.brief_draft_conversions(draft_id,revision,organization_id,actor_id,request_key,event_id,document_id,attempt_id) VALUES(?,?,?,?,?,?,?,?)",
            c.draftId(), c.revision(), c.organizationId(), c.actorId(), c.requestKey(), c.eventId(), c.documentId(), c.attemptId());
        jdbc.update("UPDATE eventorch.brief_drafts SET lifecycle='CONVERTED',expires_at=least(expires_at,now()+interval '1 day') WHERE id=?", c.draftId());
    }
    @Transactional
    public void cleanup() {
        jdbc.update("DELETE FROM eventorch.brief_drafts WHERE expires_at<now() OR lifecycle='DELETED'");
        jdbc.update("DELETE FROM eventorch.brief_draft_sessions s WHERE s.expires_at<now() AND NOT EXISTS(SELECT 1 FROM eventorch.brief_drafts d WHERE d.session_hash=s.token_hash)");
        jdbc.update("DELETE FROM eventorch.brief_authoring_usage WHERE usage_day<CURRENT_DATE-30");
    }
}
