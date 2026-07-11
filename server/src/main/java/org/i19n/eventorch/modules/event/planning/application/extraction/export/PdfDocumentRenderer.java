package org.i19n.eventorch.modules.event.planning.application.extraction.export;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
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
            Fonts fonts = new Fonts();
            Ctx ctx = new Ctx(doc, fonts);
            writeSectionsCover(ctx, model);
            if (model.sections() != null && !model.sections().isEmpty()) {
                ctx.newPage();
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
        ctx.newPage();
        ctx.rect(0, H - 5, W, 5, C_ACCENT);

        float y = H - MT;
        ctx.text("EVENTORCH", ctx.f.bold, 8, C_INK5, ML, y);
        if (model.eventCode() != null) {
            float codeWidth = textWidth(model.eventCode(), ctx.f.bold, 8);
            ctx.text(model.eventCode(), ctx.f.bold, 8, C_INK5, W - MR - codeWidth, y);
        }
        y -= 38;

        ctx.text(model.documentTitle(), ctx.f.serifBold, 26, C_INK, ML, y);
        y -= 42;

        String name = model.eventName() != null ? model.eventName() : "Event";
        for (String line : wrap(name, ctx.f.serifBold, 22, CW)) {
            ctx.text(line, ctx.f.serifBold, 22, C_INK, ML, y);
            y -= 30;
        }
        y -= 8;

        String meta = "";
        if (model.dates() != null) meta += model.dates();
        if (model.venue() != null) meta += (meta.isEmpty() ? "" : "   *   ") + model.venue();
        if (!meta.isEmpty()) { ctx.text(meta, ctx.f.regular, 10, C_INK5, ML, y); y -= 22; }

        if (model.statusChip() != null) {
            ctx.text(model.statusChip(), ctx.f.bold, 9, C_OK, ML, y);
            y -= 18;
        }
        y -= 6;
        ctx.line(ML, y, W - MR, y, C_RULE, 0.75f);

        ctx.line(ML, MB + 18, W - MR, MB + 18, C_RULE, 0.5f);
        ctx.text("Confidential -- prepared by Eventorch", ctx.f.regular, 8, C_INK5, ML, MB + 4);
    }

    private void writeSectionsBody(Ctx ctx, ExportSectionsModel model) throws IOException {
        for (ExportSectionsModel.Section section : model.sections()) {
            if (section.items() == null || section.items().isEmpty()) continue;
            sectionHeading(ctx, section.title().toUpperCase());
            for (ExportSectionsModel.Item item : section.items()) {
                if (item.bullets() != null && !item.bullets().isEmpty()) {
                    subHeading(ctx, item.label());
                    for (String bullet : item.bullets()) {
                        bodyText(ctx, "*  " + bullet);
                    }
                } else if (item.label() != null) {
                    field(ctx, item.label(), item.text());
                } else {
                    bodyText(ctx, item.text());
                }
            }
        }
        ctx.line(ML, MB + 18, W - MR, MB + 18, C_RULE, 0.5f);
        ctx.text("Confidential -- Eventorch  |  " + safe(model.eventName()), ctx.f.regular, 8, C_INK5, ML, MB + 4);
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
            PDType1Font font = isHeader ? ctx.f.bold : ctx.f.regular;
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

    private float textWidth(String text, PDType1Font font, float size) throws IOException {
        return font.getStringWidth(sanitize(text)) / 1000f * size;
    }

    private List<String> wrap(String text, PDType1Font font, float size, float maxWidth) throws IOException {
        if (text == null || text.isBlank()) return List.of();
        List<String> lines = new ArrayList<>();
        for (String para : sanitize(text).split("\n")) {
            if (para.isBlank()) { lines.add(""); continue; }
            String[] words = para.split(" ");
            StringBuilder line = new StringBuilder();
            for (String word : words) {
                if (word.isEmpty()) continue;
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

    private static String sanitize(String text) {
        if (text == null) return "";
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
        final PDType1Font bold, regular, italic, serifBold, serif;

        Fonts() {
            bold      = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            regular   = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            italic    = new PDType1Font(Standard14Fonts.FontName.HELVETICA_OBLIQUE);
            serifBold = new PDType1Font(Standard14Fonts.FontName.TIMES_BOLD);
            serif     = new PDType1Font(Standard14Fonts.FontName.TIMES_ROMAN);
        }
    }

    private static class Ctx {
        final PDDocument doc;
        final Fonts f;
        PDPageContentStream cs;
        float y;

        Ctx(PDDocument doc, Fonts fonts) {
            this.doc = doc;
            this.f = fonts;
        }

        void newPage() throws IOException {
            if (cs != null) cs.close();
            PDPage page = new PDPage(PDRectangle.A4);
            doc.addPage(page);
            cs = new PDPageContentStream(doc, page);
            y = H - MT;
        }

        void finish() throws IOException {
            if (cs != null) { cs.close(); cs = null; }
        }

        void ensureSpace(float height) throws IOException {
            if (y - height < MB + 24) newPage();
        }

        void text(String raw, PDType1Font font, float size, Color color, float x, float textY) throws IOException {
            String s = sanitize(raw);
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

        private static String sanitize(String text) {
            if (text == null) return "";
            return text
                .replace('’', '\'').replace('‘', '\'')
                .replace('“', '"').replace('”', '"')
                .replace('–', '-').replace('—', '-')
                .replace(' ', ' ')
                .replace("…", "...")
                .replaceAll("[^\\x00-\\xFF]", "?");
        }
    }
}
