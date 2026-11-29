package org.i19n.eventorch.modules.briefauthoring.application.port;

import org.i19n.eventorch.modules.briefauthoring.application.BriefDraftService.Snapshot;

public interface BriefDraftExportPort {
    record Document(byte[] bytes, String contentType, String extension) {}
    Document export(Snapshot snapshot, String format);
}
