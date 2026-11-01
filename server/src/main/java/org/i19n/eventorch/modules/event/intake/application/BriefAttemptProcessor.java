package org.i19n.eventorch.modules.event.intake.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.port.BriefAttemptStore;
import org.i19n.eventorch.modules.event.intake.application.port.BriefAttemptStore.Attempt;
import org.i19n.eventorch.modules.event.intake.application.extraction.*;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.BriefAnalysisPipeline;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.planning.application.port.FileStoragePort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
@Slf4j
public class BriefAttemptProcessor {
    private final BriefAttemptStore store;
    private final FileStoragePort files;
    private final BriefFileExtractionService reader;
    private final BriefAnalysisPipeline pipeline;
    private final CorporateEventAIPort provider;
    private final BriefFactCompiler compiler;
    private final GeneratedBriefMapper generatedBriefs;
    private final BriefTitleResolver titles;
    private final BriefIngestionService publisher;
    private final EventCollaborationPort events;
    private final PlatformTransactionManager transactions;
    private final JsonMapper mapper = JsonMapper.builder().build();

    public void process(Attempt attempt) {
        String step = "reading the saved source";
        try {
            if (!store.actorCanPublish(attempt)) throw new BriefAnalysisFailure("FORBIDDEN", "Your access changed. Ask a lead planner to retry this brief.", false);
            var source = store.source(attempt.documentId(),attempt.eventId()).orElseThrow();
            String text = source.rawText();
            // Once read, rawText is the saved source for every retry. File-only receipts have empty text;
            // a fresh uploaded source still needs reading even when planner notes were supplied.
            if (source.storageKey()!=null && !hasSavedText(attempt)) {
                String extracted = reader.extract(source.filename(),files.retrieve(source.storageKey())).text();
                text = extracted + (source.notes() == null || source.notes().isBlank()?"":"\n\nPlanner notes:\n"+source.notes());
            }
            if (text == null || text.isBlank() || text.length()>150000)
                throw new BriefAnalysisFailure("UNREADABLE_SOURCE","No readable brief was found. Upload a text-based file or paste the brief (up to 150,000 characters).",false);
            store.saveText(source.id(),text,titles.fromText(text).orElse(null));
            publisher.requireResolvedIdentity(attempt.documentId(),attempt.identityChoice());
            var authored = store.authoringSnapshot(attempt.documentId());
            if (authored.isEmpty()) store.stage(attempt.id(),"ANALYZING",provider.providerName(),provider.modelName());
            step = authored.isPresent() ? "mapping the authored brief" : "analyzing the brief";
            BriefAnalysisPipeline.BriefAnalysisResult result = authored.isPresent()
                ? generatedBriefs.map(authored.get())
                : pipeline.analyze(new BriefAnalysisPipeline.BriefAnalysisRequest(text,source.fileId()==null?"PASTED":"UPLOADED"));
            store.candidate(attempt.id(),mapper.writeValueAsString(result));
            store.stage(attempt.id(),"VALIDATING",authored.isPresent()?"structured-authoring":provider.providerName(),
                authored.isPresent()?generatedBriefs.snapshot(authored.get()).content().schemaVersion():provider.modelName());
            step = "validating the event details";
            var compiled = authored.isPresent() ? compiler.compileAuthored(result,text) : compiler.compile(result,text);
            step = "saving the planning details";
            new TransactionTemplate(transactions).executeWithoutResult(tx -> {
                store.lockEvent(attempt.eventId(),attempt.organizationId());
                var current = store.find(attempt.id()).orElseThrow();
                if (!current.active()) return; // An expired lease cannot later publish.
                var event = events.findEventById(attempt.eventId()).orElseThrow();
                if (!store.actorCanPublish(attempt)) {
                    store.finish(attempt.id(),"FAILED_FINAL","FORBIDDEN","Your access changed during analysis. Ask a lead planner to retry the saved source.");
                    return;
                }
                if (event.isConceptLocked() || event.isGraphLocked()) {
                    store.finish(attempt.id(),"SUPERSEDED","LOCKED","The event was locked during analysis. Reopen the concept before retrying the saved source.");
                    return;
                }
                if (!store.revision(attempt.eventId()).equals(attempt.expectedRevision())) {
                    store.finish(attempt.id(),"SUPERSEDED","REVISION_CHANGED","The event or brief changed during analysis. Review the current version, then retry if needed.");
                    return;
                }
                publisher.publish(attempt.documentId(),attempt.actorId(),compiled,attempt.identityChoice());
                store.finish(attempt.id(),"READY_FOR_REVIEW",null,"Your brief is ready to review.");
            });
        } catch (BriefAnalysisFailure e) {
            String status = switch (e.code()) {
                case "FORBIDDEN" -> "FAILED_FINAL";
                case "UNSUPPORTED" -> "UNSUPPORTED";
                default -> e.retryable()?"FAILED_RETRYABLE":"NEEDS_INPUT";
            };
            store.finish(attempt.id(),status,e.code(),e.getMessage());
        } catch (BriefFileExtractionService.UnsupportedBriefFileException e) {
            store.finish(attempt.id(),"NEEDS_INPUT","UNREADABLE_SOURCE",e.getMessage());
        } catch (Exception e) {
            // Log locations without exception messages that may contain private brief data.
            log.warn("brief_attempt_failed attempt={} step={} exception={} locations={}",
                attempt.id(),step,e.getClass().getSimpleName(),java.util.Arrays.toString(e.getStackTrace()));
            store.finish(attempt.id(),"FAILED_RETRYABLE","PROCESSING_FAILED",
                "A server error occurred while " + step + ". Your source is saved, but the Brief Understanding was not updated. "
                    + "Retry the saved source; you do not need to upload it again. If it fails again, contact support with reference " + attempt.id() + ".");
        }
    }
    private boolean hasSavedText(Attempt a) {
        // The receipt tracks source processing separately from analysis; the adapter owns this flag.
        return store.textReady(a.documentId());
    }
}
