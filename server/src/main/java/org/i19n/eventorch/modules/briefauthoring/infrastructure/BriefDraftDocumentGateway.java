package org.i19n.eventorch.modules.briefauthoring.infrastructure;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.briefauthoring.application.BriefDraftService.Snapshot;
import org.i19n.eventorch.modules.briefauthoring.application.port.BriefDraftExportPort;
import org.i19n.eventorch.modules.briefauthoring.domain.*;
import org.i19n.eventorch.modules.event.planning.application.extraction.export.*;
import org.springframework.stereotype.Component;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Component
@RequiredArgsConstructor
public class BriefDraftDocumentGateway implements BriefDraftExportPort {
    private final SectionDocumentExportService renderer;
    public Document export(Snapshot snapshot, String format) {
        if (format.equals("txt")) return new Document(snapshot.content().readable(snapshot.intent(), snapshot.revision()).getBytes(StandardCharsets.UTF_8), "text/plain;charset=UTF-8", "txt");
        List<ExportSectionsModel.Section> sections = new ArrayList<>();
        for (int chapter = 1; chapter <= 4; chapter++) {
            List<ExportSectionsModel.Item> items = new ArrayList<>();
            for (BriefField key : BriefField.values()) if (key.chapter == chapter) {
                var field = snapshot.content().field(key).orElseThrow();
                items.add(ExportSectionsModel.Item.field(key.label,
                    (field.value() == null ? (field.disposition() == BriefContent.Disposition.NOT_APPLICABLE ? "Not applicable" : "Not decided yet") : field.value())
                        + " [" + field.disposition() + "; " + field.origin() + "]"));
            }
            sections.add(new ExportSectionsModel.Section(BriefField.chapterTitle(chapter), items));
        }
        sections.add(new ExportSectionsModel.Section("Sources, suggestions and open decisions", List.of(
            ExportSectionsModel.Item.field("Original description", snapshot.intent()),
            ExportSectionsModel.Item.paragraph("AI-assisted draft, revision " + snapshot.revision() + ". Suggestions require author adoption. Unknown details remain undecided. Author adoption does not mean client approval, spending authority or a confirmed booking."))));
        var model = new ExportSectionsModel("Draft event brief", snapshot.content().title(), "Revision " + snapshot.revision(), null, null, "Draft", sections);
        var document = renderer.render(model, format);
        return new Document(document.bytes(), document.contentType(), document.extension());
    }
}
