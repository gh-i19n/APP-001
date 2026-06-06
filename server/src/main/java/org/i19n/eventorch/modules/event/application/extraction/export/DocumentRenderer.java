package org.i19n.eventorch.modules.event.application.extraction.export;

public interface DocumentRenderer {
    byte[] render(BigIdeaDocumentModel model);
    String contentType();
    String fileExtension();
}
