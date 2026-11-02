package org.i19n.eventorch.modules.event.planning.application.extraction.export;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.interactive.documentnavigation.outline.PDDocumentOutline;
import org.apache.pdfbox.pdmodel.interactive.documentnavigation.outline.PDOutlineItem;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

@Component
class PdfDocumentRenderer implements DocumentRenderer {

    private static final float W  = PDRectangle.A4.getWidth();
    private static final float H  = PDRectangle.A4.getHeight();
    private static final float ML = 58f;
    private static final float MR = 58f;
    private static final float MT = 64f;
    private static final float MB = 52f;
    private static final float CW = W - ML - MR;

    private static final Color C_INK    = new Color(0x12, 0x12, 0x18);
    private static final Color C_INK3   = new Color(0x44, 0x44, 0x55);
    private static final Color C_INK5   = new Color(0x88, 0x88, 0x99);
    private static final Color C_ACCENT = new Color(0x7C, 0x3A, 0xED);
    private static final Color C_RULE   = new Color(0xDD, 0xDD, 0xDD);
    private static final Color C_OK     = new Color(0x16, 0xA3, 0x4A);

    @Override
    public String contentType() { return "application/pdf"; }

    @Override
    public String fileExtension() { return "pdf"; }

    @Override
    public byte[] render(BigIdeaDocumentModel model) {
        try (PDDocument doc = new PDDocument()) {
            Fonts fonts = new Fonts();
            Ctx ctx = new Ctx(doc, fonts);
            writeCover(ctx, model);
            if (model.bigIdea() != null) {
                ctx.newPage();
                writeBody(ctx, model);
            }
            ctx.finish();
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            doc.save(bos);
            return bos.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("PDF generation failed", e);
        }
    }

    @Override
    public byte[] render(ExportSectionsModel model) {
        try (PDDocument doc = new PDDocument()) {
            doc.getDocumentInformation().setTitle(model.eventName() + " - " + model.documentTitle());
            doc.getDocumentInformation().setAuthor("Eventorch");
            Fonts fonts = new Fonts(doc);
            Ctx ctx = new Ctx(doc, fonts, model);
            ctx.newPage();
            if (model.overview() == null) writeSectionsCover(ctx, model);
            else { writeOverview(ctx, model); ctx.newPage(); }
            if (model.sections() != null && !model.sections().isEmpty()) {
                writeSectionsBody(ctx, model);
            }
            ctx.finish();
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            doc.save(bos);
            return bos.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("PDF generation failed", e);
        }
    }

    private void writeSectionsCover(Ctx ctx, ExportSectionsModel model) throws IOException {
        sectionLines(ctx, wrap(model.documentTitle(), ctx.f.regular, 11, CW), ctx.f.regular, 11, 17, C_INK3, ML);
        ctx.y -= 8;
        sectionLines(ctx, wrap(model.eventName() == null ? "Event" : model.eventName(), ctx.f.bold, 24, CW),
            ctx.f.bold, 24, 31, C_INK, ML);
        ctx.y -= 5;
        for (String meta : new String[]{model.dates(), model.venue(), model.statusChip()}) {
            if (meta != null && !meta.isBlank())
                sectionLines(ctx, wrap(meta, ctx.f.regular, 10, CW), ctx.f.regular, 10, 16, C_INK3, ML);
        }
        ctx.y -= 8;
    }

    private void writeOverview(Ctx ctx, ExportSectionsModel model) throws IOException {
        var overview = model.overview();
        sectionLines(ctx, wrap(overview.organization() == null ? "Event planning" : overview.organization(), ctx.f.bold, 11, CW), ctx.f.bold, 11, 16, C_INK, ML);
        ctx.y -= 20;
        ctx.text("EVENT BRIEF", ctx.f.regular, 10, C_INK3, ML, ctx.y);
        ctx.y -= 24;
        sectionLines(ctx, wrap(overview.title(), ctx.f.bold, 26, CW), ctx.f.bold, 26, 33, C_INK, ML);
        ctx.y -= 3;
        sectionLines(ctx, wrap(model.eventCode() + "  /  " + model.statusChip(), ctx.f.regular, 10, CW), ctx.f.regular, 10, 15, C_INK3, ML);
        ctx.y -= 20;
        ctx.text("Purpose", ctx.f.bold, 11, C_INK, ML, ctx.y); ctx.y -= 20;
        sectionLines(ctx, wrap(overview.purpose(), ctx.f.regular, 11, CW), ctx.f.regular, 11, 16, C_INK3, ML);
        ctx.y -= 18;
        for (int i = 0; i < overview.facts().size(); i += 2) {
            float height = 0;
            for (int j = i; j < Math.min(i + 2, overview.facts().size()); j++)
                height = Math.max(height, 38 + wrap(overview.facts().get(j).value(), ctx.f.bold, 10, CW / 2 - 30).size() * 14);
            ctx.ensureSpace(height);
            ctx.rect(ML, ctx.y - height + 12, CW, height, new Color(0xF1, 0xF3, 0xF4));
            for (int j = i; j < Math.min(i + 2, overview.facts().size()); j++) {
                var fact = overview.facts().get(j); float x = ML + 14 + (j - i) * CW / 2;
                ctx.text(fact.label(), ctx.f.regular, 9, C_INK3, x, ctx.y - 5);
                float y = ctx.y - 25;
                for (String line : wrap(fact.value(), ctx.f.bold, 10, CW / 2 - 30)) { ctx.text(line, ctx.f.bold, 10, C_INK, x, y); y -= 14; }
            }
            ctx.y -= height;
        }
        ctx.y -= 24;
        ctx.ensureSpace(70);
        ctx.text("Review focus", ctx.f.bold, 11, C_INK, ML, ctx.y); ctx.y -= 19;
        sectionLines(ctx, wrap(overview.reviewFocus(), ctx.f.regular, 10.5f, CW), ctx.f.regular, 10.5f, 15, C_INK3, ML);
        ctx.y -= 20;
        ctx.ensureSpace(135);
        ctx.text("In this brief", ctx.f.bold, 11, C_INK, ML, ctx.y); ctx.y -= 20;
        int half = (model.sections().size() + 1) / 2;
        float top = ctx.y;
        for (int i = 0; i < model.sections().size(); i++) {
            if (i == half) ctx.y = top;
            float x = ML + (i >= half ? CW / 2 + 8 : 0);
            float y = ctx.y;
            ctx.text(String.format("%02d", i + 1), ctx.f.bold, 8, C_INK, x, y);
            for (String line : wrap(model.sections().get(i).title(), ctx.f.regular, 8.5f, CW / 2 - 32)) {
                ctx.text(line, ctx.f.regular, 8.5f, C_INK3, x + 20, y); y -= 11;
            }
            ctx.y = y - 6;
        }
    }

    private void writeSectionsBody(Ctx ctx, ExportSectionsModel model) throws IOException {
        PDDocumentOutline outline = new PDDocumentOutline();
        ctx.doc.getDocumentCatalog().setDocumentOutline(outline);
        int number = 0;
        for (ExportSectionsModel.Section section : model.sections()) {
            if (section.items() == null || section.items().isEmpty()) continue;
            List<String> heading = wrap(section.title(), ctx.f.bold, 15, CW - 34);
            float opening = sectionKeepHeight(ctx, section.items().getFirst());
            if (section.items().size() > 1 && section.items().get(1).table() != null)
                opening += sectionKeepHeight(ctx, section.items().get(1));
            ctx.sectionTitle = section.title();
            ctx.ensureSpace(32 + heading.size() * 20 + opening);
            PDOutlineItem bookmark = new PDOutlineItem();
            bookmark.setTitle(String.format("%02d  %s", ++number, section.title()));
            bookmark.setDestination(ctx.doc.getPage(ctx.doc.getNumberOfPages() - 1));
            outline.addLast(bookmark);
            ctx.y -= 16;
            ctx.text(String.format("%02d", number), ctx.f.bold, 11, C_INK3, ML, ctx.y);
            sectionLines(ctx, heading, ctx.f.bold, 15, 20, C_INK, ML + 34);
            ctx.y -= 12;
            for (int itemIndex = 0; itemIndex < section.items().size(); itemIndex++) {
                var item = section.items().get(itemIndex);
                float keep = sectionKeepHeight(ctx, item);
                if (itemIndex + 1 < section.items().size() && section.items().get(itemIndex + 1).table() != null)
                    keep += sectionKeepHeight(ctx, section.items().get(itemIndex + 1));
                ctx.ensureSpace(keep);
                if (item.label() != null) {
                    ctx.y -= 4;
                    sectionLines(ctx, wrap(item.label(), ctx.f.bold, 10.5f, CW), ctx.f.bold, 10.5f, 15, C_INK, ML);
                    ctx.y -= 3;
                }
                if (item.table() != null) writeTable(ctx, item.table());
                else if (item.bullets() != null && !item.bullets().isEmpty()) {
                    for (String bullet : item.bullets()) {
                        List<String> lines = wrap(bullet, ctx.f.regular, 10.5f, CW - 15);
                        ctx.ensureSpace(Math.min(2, lines.size()) * 15);
                        ctx.text("•", ctx.f.regular, 10.5f, C_INK3, ML + 2, ctx.y);
                        sectionLines(ctx, lines, ctx.f.regular, 10.5f, 15, C_INK3, ML + 15);
                        ctx.y -= 4;
                    }
                } else sectionLines(ctx, wrap(item.text(), ctx.f.regular, 10.5f, CW), ctx.f.regular, 10.5f, 15, C_INK3, ML);
                ctx.y -= 8;
            }
        }
        outline.openNode();
    }

    private float sectionKeepHeight(Ctx ctx, ExportSectionsModel.Item item) throws IOException {
        float label = wrap(item.label(), ctx.f.bold, 10.5f, CW).size() * 15;
        if (item.table() == null) return label + 45;
        var table = item.table();
        float[] widths = tableWidths(table);
        int header = tableLines(ctx, table.columns(), widths, true).stream().mapToInt(List::size).max().orElse(1);
        int first = table.rows().isEmpty() ? 1 : tableLines(ctx, table.rows().getFirst(), widths, false).stream().mapToInt(List::size).max().orElse(1);
        return label + header * 13 + 18 + Math.min(220, first * 13 + 18);
    }

    private float[] tableWidths(ExportSectionsModel.Table table) {
        float total = table.widths().stream().mapToInt(Integer::intValue).sum();
        float[] widths = new float[table.columns().size()];
        for (int i = 0; i < widths.length; i++) widths[i] = CW * table.widths().get(i) / total;
        return widths;
    }

    private void writeTable(Ctx ctx, ExportSectionsModel.Table table) throws IOException {
        float[] widths = tableWidths(table);
        var header = tableLines(ctx, table.columns(), widths, true);
        int headerLines = header.stream().mapToInt(List::size).max().orElse(1);
        float headerHeight = headerLines * 13 + 18;
        int firstLines = table.rows().isEmpty() ? 1 : tableLines(ctx, table.rows().getFirst(), widths, false).stream().mapToInt(List::size).max().orElse(1);
        ctx.ensureSpace(headerHeight + Math.min(220, firstLines * 13 + 18));
        tableSlice(ctx, header, widths, 0, headerLines, true, false);
        int rowIndex = 0;
        for (var row : table.rows()) {
            var lines = tableLines(ctx, row, widths, false);
            int max = lines.stream().mapToInt(List::size).max().orElse(1);
            float height = max * 13 + 18;
            if (ctx.y - height < MB + 24 && height <= H - 78 - MB - 24 - headerHeight) {
                ctx.newPage(); tableSlice(ctx, header, widths, 0, headerLines, true, false);
            }
            int offset = 0;
            while (offset < max) {
                int available = (int) ((ctx.y - MB - 24 - 18) / 13);
                if (available < 2) { ctx.newPage(); tableSlice(ctx, header, widths, 0, headerLines, true, false); continue; }
                int count = Math.min(max - offset, available);
                tableSlice(ctx, lines, widths, offset, count, false, rowIndex % 2 == 0);
                offset += count;
                if (offset < max) { ctx.newPage(); tableSlice(ctx, header, widths, 0, headerLines, true, false); }
            }
            rowIndex++;
        }
        ctx.y -= 8;
    }

    private List<List<String>> tableLines(Ctx ctx, List<String> row, float[] widths, boolean header) throws IOException {
        List<List<String>> lines = new ArrayList<>();
        for (int i = 0; i < row.size(); i++) lines.add(wrap(row.get(i), header ? ctx.f.bold : ctx.f.regular, 9, widths[i] - 20));
        return lines;
    }

    private void tableSlice(Ctx ctx, List<List<String>> cells, float[] widths, int offset, int count, boolean header, boolean shaded) throws IOException {
        float height = count * 13 + 18;
        if (header || shaded) ctx.rect(ML, ctx.y - height + 10, CW, height,
            header ? new Color(0x30, 0x39, 0x41) : new Color(0xF1, 0xF3, 0xF4));
        float x = ML;
        for (int col = 0; col < cells.size(); col++) {
            var lines = cells.get(col);
            for (int i = offset; i < Math.min(offset + count, lines.size()); i++)
                ctx.text(lines.get(i), header ? ctx.f.bold : ctx.f.regular, 9,
                    header ? Color.WHITE : C_INK, x + 10, ctx.y - 6 - (i - offset) * 13);
            x += widths[col];
        }
        ctx.y -= height;
    }

    private void sectionLines(Ctx ctx, List<String> lines, PDFont font, float size, float leading, Color color, float x) throws IOException {
        for (int index = 0; index < lines.size(); index++) {
            // Do not leave a single final line on a new page.
            ctx.ensureSpace(index == lines.size() - 2 ? leading * 2 : leading);
            ctx.text(lines.get(index), font, size, color, x, ctx.y);
            ctx.y -= leading;
        }
    }

    // ── Cover page ────────────────────────────────────────────────────

    private void writeCover(Ctx ctx, BigIdeaDocumentModel model) throws IOException {
        ctx.newPage();
        BigIdea bi = model.bigIdea();

        // Accent bar at top
        ctx.rect(0, H - 5, W, 5, C_ACCENT);

        // Branding line
        float y = H - MT;
        ctx.text("EVENTORCH", ctx.f.bold, 8, C_INK5, ML, y);
        if (model.eventCode() != null) {
            float codeWidth = textWidth(model.eventCode(), ctx.f.bold, 8);
            ctx.text(model.eventCode(), ctx.f.bold, 8, C_INK5, W - MR - codeWidth, y);
        }
        y -= 38;

        // Title
        ctx.text("The Big Idea Blueprint", ctx.f.serifBold, 26, C_INK, ML, y);
        y -= 42;

        // Event name
        String name = model.eventName() != null ? model.eventName() : "Event";
        for (String line : wrap(name, ctx.f.serifBold, 22, CW)) {
            ctx.text(line, ctx.f.serifBold, 22, C_INK, ML, y);
            y -= 30;
        }
        y -= 8;

        // Meta
        String meta = buildMeta(model);
        if (!meta.isEmpty()) { ctx.text(meta, ctx.f.regular, 10, C_INK5, ML, y); y -= 22; }

        // Status chip
        if (bi != null && "APPROVED".equals(bi.status())) {
            ctx.text("APPROVED", ctx.f.bold, 9, C_OK, ML, y);
            y -= 18;
        }
        y -= 6;

        // Rule
        ctx.line(ML, y, W - MR, y, C_RULE, 0.75f);
        y -= 28;

        // Big Idea preview
        if (bi != null && bi.bigIdea() != null) {
            ctx.text("THE BIG IDEA", ctx.f.bold, 8, C_INK5, ML, y);
            y -= 16;
            for (String line : wrap(bi.bigIdea(), ctx.f.serifBold, 15, CW)) {
                if (y < MB + 50) break;
                ctx.text(line, ctx.f.serifBold, 15, C_INK, ML, y);
                y -= 22;
            }
            y -= 8;
        }

        // Strategic proposition
        if (bi != null && bi.singleMindedProposition() != null) {
            ctx.text("STRATEGIC PROPOSITION", ctx.f.bold, 8, C_INK5, ML, y);
            y -= 16;
            for (String line : wrap(bi.singleMindedProposition(), ctx.f.italic, 11, CW)) {
                if (y < MB + 40) break;
                ctx.text(line, ctx.f.italic, 11, C_INK3, ML, y);
                y -= 17;
            }
        }

        // Confidential footer
        ctx.line(ML, MB + 18, W - MR, MB + 18, C_RULE, 0.5f);
        ctx.text("Confidential -- prepared by Eventorch", ctx.f.regular, 8, C_INK5, ML, MB + 4);
    }

    // ── Content pages ─────────────────────────────────────────────────

    private void writeBody(Ctx ctx, BigIdeaDocumentModel model) throws IOException {
        BigIdea bi = model.bigIdea();

        sectionHeading(ctx, "EXECUTIVE SUMMARY");
        field(ctx, "Business Objective", bi.businessObjective());
        field(ctx, "Theme", bi.theme());
        field(ctx, "Tagline", bi.tagline());
        field(ctx, "Key Message", bi.keyMessage());
        field(ctx, "Rationale", bi.rationale());
        if (bi.singleMindedProposition() != null)
            field(ctx, "Strategic Proposition", bi.singleMindedProposition());

        boolean hasFoundation = bi.businessContext() != null || bi.strategicPriority() != null
            || bi.strategicTension() != null || bi.audienceInsight() != null;
        if (hasFoundation) {
            sectionHeading(ctx, "STRATEGIC FOUNDATION");
            field(ctx, "Business Context", bi.businessContext());
            field(ctx, "Strategic Priority", bi.strategicPriority());
            field(ctx, "Strategic Tension", bi.strategicTension());
            field(ctx, "Audience Insight", bi.audienceInsight());
            field(ctx, "Organisational Relevance", bi.organizationalRelevance());
            field(ctx, "Distinctiveness", bi.distinctiveness());
        }

        if (bi.primaryAudience() != null || bi.audienceTransformation() != null) {
            sectionHeading(ctx, "AUDIENCE");
            field(ctx, "Primary Audience", bi.primaryAudience());
            field(ctx, "Current State", bi.currentAudienceState());
            field(ctx, "Desired State", bi.desiredAudienceState());
            if (bi.audienceTransformation() != null) {
                subHeading(ctx, "Audience Transformation");
                audienceTable(ctx, bi.audienceTransformation());
            }
        }

        if (bi.experiencePrinciples() != null && !bi.experiencePrinciples().isEmpty()) {
            sectionHeading(ctx, "EXPERIENCE PRINCIPLES");
            for (int i = 0; i < bi.experiencePrinciples().size(); i++) {
                BigIdea.ExperiencePrinciple p = bi.experiencePrinciples().get(i);
                subHeading(ctx, (i + 1) + ".  " + p.title());
                bodyText(ctx, p.description());
                field(ctx, "Planning Implication", p.planningImplication());
            }
        }

        if (bi.applicationGuide() != null) {
            sectionHeading(ctx, "APPLICATION GUIDE");
            BigIdea.ApplicationGuide g = bi.applicationGuide();
            field(ctx, "Pre-event Communication", g.preEventCommunication());
            field(ctx, "Arrival Moment", g.arrivalMoment());
            field(ctx, "Opening Keynote", g.openingKeynote());
            field(ctx, "Leadership Content", g.leadershipContent());
            field(ctx, "Agenda Flow", g.agenda());
            field(ctx, "Workshops", g.workshops());
            field(ctx, "Networking", g.networking());
            field(ctx, "Client Commitment", g.clientCommitment());
            field(ctx, "Awards", g.awards());
            field(ctx, "Visual Design", g.visualDesign());
            field(ctx, "Closing Moment", g.closingMoment());
            field(ctx, "Post-event Activation", g.postEvent());
        }

        if (bi.visualDirection() != null) {
            sectionHeading(ctx, "VISUAL & VERBAL DIRECTION");
            BigIdea.VisualDirection vd = bi.visualDirection();
            field(ctx, "Tone of Voice", vd.toneOfVoice());
            field(ctx, "Stage Direction", vd.stageDirection());
            field(ctx, "Brand Guardrails", vd.brandGuardrails());
            if (vd.keyWords() != null && !vd.keyWords().isEmpty())
                field(ctx, "Key Words", String.join(", ", vd.keyWords()));
            if (vd.visualMetaphors() != null && !vd.visualMetaphors().isEmpty())
                field(ctx, "Visual Metaphors", String.join(", ", vd.visualMetaphors()));
            if (vd.thingsToAvoid() != null && !vd.thingsToAvoid().isEmpty())
                field(ctx, "Things to Avoid", String.join(", ", vd.thingsToAvoid()));
        }

        ctx.line(ML, MB + 18, W - MR, MB + 18, C_RULE, 0.5f);
        ctx.text("Confidential -- Eventorch  |  " + safe(model.eventName()), ctx.f.regular, 8, C_INK5, ML, MB + 4);
    }

    // ── Layout primitives ─────────────────────────────────────────────

    private void sectionHeading(Ctx ctx, String title) throws IOException {
        ctx.ensureSpace(40);
        ctx.y -= 16;
        ctx.line(ML, ctx.y, W - MR, ctx.y, C_RULE, 0.5f);
        ctx.y -= 13;
        ctx.text(title, ctx.f.bold, 9, C_ACCENT, ML, ctx.y);
        ctx.y -= 16;
    }

    private void subHeading(Ctx ctx, String text) throws IOException {
        if (text == null || text.isBlank()) return;
        ctx.ensureSpace(30);
        ctx.y -= 8;
        ctx.text(text, ctx.f.bold, 11, C_INK, ML, ctx.y);
        ctx.y -= 16;
    }

    private void field(Ctx ctx, String label, String value) throws IOException {
        if (value == null || value.isBlank()) return;
        List<String> lines = wrap(value, ctx.f.regular, 10.5f, CW);
        float lineH = 15.5f;
        ctx.ensureSpace(13 + lineH * lines.size() + 6);
        ctx.text(label.toUpperCase(), ctx.f.bold, 8, C_INK5, ML, ctx.y);
        ctx.y -= 13;
        for (String line : lines) {
            ctx.text(line, ctx.f.regular, 10.5f, C_INK3, ML, ctx.y);
            ctx.y -= lineH;
        }
        ctx.y -= 6;
    }

    private void bodyText(Ctx ctx, String text) throws IOException {
        if (text == null || text.isBlank()) return;
        List<String> lines = wrap(text, ctx.f.regular, 10.5f, CW);
        float lineH = 15.5f;
        for (String line : lines) {
            ctx.ensureSpace(lineH);
            ctx.text(line, ctx.f.regular, 10.5f, C_INK3, ML, ctx.y);
            ctx.y -= lineH;
        }
        ctx.y -= 4;
    }

    private void audienceTable(Ctx ctx, BigIdea.AudienceTransformation t) throws IOException {
        float col0 = 58f;
        float col1 = (CW - col0) / 2f;
        float rowH = 28f;
        ctx.ensureSpace(rowH * 4 + 12);
        ctx.y -= 4;

        String[][] rows = {
            {"DIMENSION", "BEFORE", "AFTER"},
            {"Think", safe(t.thinkBefore()), safe(t.thinkAfter())},
            {"Feel",  safe(t.feelBefore()),  safe(t.feelAfter())},
            {"Do",    safe(t.doBefore()),    safe(t.doAfter())},
        };
        float[] xs = {ML, ML + col0, ML + col0 + col1};

        for (int r = 0; r < rows.length; r++) {
            boolean isHeader = r == 0;
            if (isHeader) {
                ctx.rect(ML - 2, ctx.y - rowH + 4, CW + 4, rowH, new Color(0xF0, 0xF0, 0xF5));
            }
            ctx.line(ML - 2, ctx.y - rowH + 4, ML + CW + 2, ctx.y - rowH + 4, C_RULE, 0.4f);
            float textY = ctx.y - 8;
            PDFont font = isHeader ? ctx.f.bold : ctx.f.regular;
            float size = isHeader ? 8f : 9.5f;
            Color color = isHeader ? C_INK5 : C_INK3;
            for (int c = 0; c < 3; c++) {
                float colW = c == 0 ? col0 - 4 : col1 - 8;
                List<String> cellLines = wrap(rows[r][c], font, size, colW);
                for (int cl = 0; cl < Math.min(cellLines.size(), 2); cl++) {
                    ctx.text(cellLines.get(cl), font, size,
                        (c == 0 && !isHeader) ? C_INK : color,
                        xs[c] + 2, textY - cl * (size * 1.3f));
                }
            }
            ctx.y -= rowH;
        }
        ctx.y -= 8;
    }

    // ── Helpers ───────────────────────────────────────────────────────

    private static String buildMeta(BigIdeaDocumentModel model) {
        String meta = "";
        if (model.dates() != null) meta += model.dates();
        if (model.venue() != null) meta += (meta.isEmpty() ? "" : "   *   ") + model.venue();
        return meta;
    }

    private float textWidth(String text, PDFont font, float size) throws IOException {
        return font.getStringWidth(sanitize(text, font)) / 1000f * size;
    }

    private List<String> wrap(String text, PDFont font, float size, float maxWidth) throws IOException {
        if (text == null || text.isBlank()) return List.of();
        List<String> lines = new ArrayList<>();
        for (String para : sanitize(text, font).split("\n")) {
            if (para.isBlank()) { lines.add(""); continue; }
            String[] words = para.split("\\s+");
            StringBuilder line = new StringBuilder();
            for (String word : words) {
                if (word.isEmpty()) continue;
                // Split long URLs or identifiers rather than drawing outside the page margin.
                if (font.getStringWidth(word) / 1000f * size > maxWidth) {
                    if (!line.isEmpty()) { lines.add(line.toString()); line.setLength(0); }
                    for (int offset = 0; offset < word.length();) {
                        int codePoint = word.codePointAt(offset);
                        String part = new String(Character.toChars(codePoint));
                        if (font.getStringWidth(line + part) / 1000f * size > maxWidth && !line.isEmpty()) {
                            lines.add(line.toString()); line.setLength(0);
                        }
                        line.append(part);
                        offset += Character.charCount(codePoint);
                    }
                    continue;
                }
                String test = line.isEmpty() ? word : line + " " + word;
                if (font.getStringWidth(test) / 1000f * size > maxWidth && !line.isEmpty()) {
                    lines.add(line.toString());
                    line = new StringBuilder(word);
                } else {
                    if (!line.isEmpty()) line.append(" ");
                    line.append(word);
                }
            }
            if (!line.isEmpty()) lines.add(line.toString());
        }
        return lines;
    }

    private static String sanitize(String text, PDFont font) throws IOException {
        if (text == null) return "";
        if (font instanceof PDType0Font unicode) {
            StringBuilder supported = new StringBuilder();
            String normalized = text.replace("\r\n", "\n").replace('\r', '\n').replace('\t', ' ')
                .replace('–', '-').replace('—', '-').replace('‑', '-').replace(' ', ' ');
            for (int codePoint : normalized.codePoints().toArray()) {
                if (codePoint == '\n') supported.append('\n');
                else if (!Character.isISOControl(codePoint)) {
                    String character = new String(Character.toChars(codePoint));
                    try {
                        unicode.encode(character);
                        supported.append(character);
                    } catch (IllegalArgumentException unsupported) {
                        supported.append('?');
                    }
                }
            }
            return supported.toString();
        }
        return text
            .replace('’', '\'').replace('‘', '\'')
            .replace('“', '"').replace('”', '"')
            .replace('–', '-').replace('—', '-')
            .replace(' ', ' ')
            .replace("…", "...")
            .replaceAll("[^\\x00-\\xFF]", "?");
    }

    private static String safe(String s) { return s != null ? s : "-"; }

    // ── Page context ──────────────────────────────────────────────────

    private static class Fonts {
        final PDFont bold, regular, italic, serifBold;

        Fonts() {
            bold      = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            regular   = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            italic    = new PDType1Font(Standard14Fonts.FontName.HELVETICA_OBLIQUE);
            serifBold = new PDType1Font(Standard14Fonts.FontName.TIMES_BOLD);
            new PDType1Font(Standard14Fonts.FontName.TIMES_ROMAN);
        }

        Fonts(PDDocument document) throws IOException {
            regular = load(document, "DejaVuSans.ttf");
            bold = load(document, "DejaVuSans-Bold.ttf");
            italic = regular;
            serifBold = bold;
        }

        private static PDFont load(PDDocument document, String name) throws IOException {
            try (InputStream stream = PdfDocumentRenderer.class.getResourceAsStream("/documents/fonts/" + name)) {
                if (stream == null) throw new IOException("Missing document font: " + name);
                return PDType0Font.load(document, stream);
            }
        }
    }

    private static class Ctx {
        final PDDocument doc;
        final Fonts f;
        final ExportSectionsModel model;
        PDPageContentStream cs;
        float y;
        String sectionTitle;

        Ctx(PDDocument doc, Fonts fonts) {
            this(doc, fonts, null);
        }

        Ctx(PDDocument doc, Fonts fonts, ExportSectionsModel model) {
            this.doc = doc;
            this.f = fonts;
            this.model = model;
        }

        void newPage() throws IOException {
            if (cs != null) cs.close();
            PDPage page = new PDPage(PDRectangle.A4);
            doc.addPage(page);
            cs = new PDPageContentStream(doc, page);
            y = H - MT;
            if (model != null) {
                String running = model.overview() == null ? "Eventorch" : (sectionTitle == null ? model.documentTitle() : sectionTitle);
                while (f.bold.getStringWidth(sanitize(running, f.bold)) / 1000f * 8.5f > CW - 90 && running.length() > 4)
                    running = running.substring(0, running.length() - 4) + "…";
                text(running, f.bold, 8.5f, C_INK3, ML, H - 35);
                String reference = model.eventCode() == null ? "" : model.eventCode();
                float width = f.regular.getStringWidth(sanitize(reference, f.regular)) / 1000f * 8.5f;
                text(reference, f.regular, 8.5f, C_INK3, W - MR - width, H - 35);
                y = H - 78;
            }
        }

        void finish() throws IOException {
            if (cs != null) { cs.close(); cs = null; }
            if (model != null) {
                for (int index = 0; index < doc.getNumberOfPages(); index++) {
                    cs = new PDPageContentStream(doc, doc.getPage(index), PDPageContentStream.AppendMode.APPEND, true, true);
                    text(model.documentTitle() + (model.overview() == null ? "" : "  /  " + model.statusChip()), f.regular, 8.5f, C_INK3, ML, 35);
                    String page = "Page " + (index + 1) + " of " + doc.getNumberOfPages();
                    float width = f.regular.getStringWidth(page) / 1000f * 8.5f;
                    text(page, f.regular, 8.5f, C_INK3, W - MR - width, 35);
                    cs.close();
                }
                cs = null;
            }
        }

        void ensureSpace(float height) throws IOException {
            if (y - height < MB + 24) newPage();
        }

        void text(String raw, PDFont font, float size, Color color, float x, float textY) throws IOException {
            String s = sanitize(raw, font);
            if (s.isEmpty()) return;
            cs.beginText();
            cs.setFont(font, size);
            cs.setNonStrokingColor(color);
            cs.newLineAtOffset(x, textY);
            cs.showText(s);
            cs.endText();
        }

        void line(float x1, float lineY, float x2, float lineY2, Color color, float lineWidth) throws IOException {
            cs.setStrokingColor(color);
            cs.setLineWidth(lineWidth);
            cs.moveTo(x1, lineY);
            cs.lineTo(x2, lineY2);
            cs.stroke();
        }

        void rect(float x, float rectY, float rw, float rh, Color color) throws IOException {
            cs.setNonStrokingColor(color);
            cs.addRect(x, rectY, rw, rh);
            cs.fill();
        }

    }
}
