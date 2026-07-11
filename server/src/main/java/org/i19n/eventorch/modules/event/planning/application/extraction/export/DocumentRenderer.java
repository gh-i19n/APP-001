package org.i19n.eventorch.modules.event.planning.application.extraction.export;

public interface DocumentRenderer {
    byte[] render(BigIdeaDocumentModel model);

    byte[] render(ExportSectionsModel model);

    String contentType();

    String fileExtension();
}
