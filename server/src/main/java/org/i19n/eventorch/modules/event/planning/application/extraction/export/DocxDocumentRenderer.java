package org.i19n.eventorch.modules.event.planning.application.extraction.export;

import org.apache.poi.xwpf.usermodel.*;
import org.apache.poi.wp.usermodel.HeaderFooterType;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.*;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigInteger;
import java.util.List;

@Component
class DocxDocumentRenderer implements DocumentRenderer {

    @Override
    public String contentType() {
        return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    }

    @Override
    public String fileExtension() {
        return "docx";
    }

    @Override
    public byte[] render(BigIdeaDocumentModel model) {
        try (XWPFDocument doc = new XWPFDocument()) {
            setPageMargins(doc);
            BigIdea bi = model.bigIdea();

            addCover(doc, model, bi);

            if (bi != null) {
                addSectionHeading(doc, "EXECUTIVE SUMMARY");
                addFieldBlock(doc, "Business Objective", bi.businessObjective());
                if (bi.singleMindedProposition() != null)
                    addFieldBlock(doc, "Strategic Proposition", bi.singleMindedProposition());
                addSubHeading(doc, "The Big Idea");
                addParagraph(doc, bi.bigIdea(), 18, true, false, "111111");
                addFieldBlock(doc, "Theme", bi.theme());
                addFieldBlock(doc, "Tagline", bi.tagline());
                addFieldBlock(doc, "Key Message", bi.keyMessage());
                addFieldBlock(doc, "Rationale", bi.rationale());

                boolean hasFoundation = bi.businessContext() != null || bi.strategicPriority() != null
                    || bi.strategicTension() != null || bi.audienceInsight() != null;
                if (hasFoundation) {
                    addSectionHeading(doc, "STRATEGIC FOUNDATION");
                    addFieldBlock(doc, "Business Context", bi.businessContext());
                    addFieldBlock(doc, "Strategic Priority", bi.strategicPriority());
                    addFieldBlock(doc, "Strategic Tension", bi.strategicTension());
                    addFieldBlock(doc, "Audience Insight", bi.audienceInsight());
                    addFieldBlock(doc, "Organisational Relevance", bi.organizationalRelevance());
                    addFieldBlock(doc, "Distinctiveness", bi.distinctiveness());
                }

                if (bi.primaryAudience() != null || bi.audienceTransformation() != null) {
                    addSectionHeading(doc, "AUDIENCE");
                    addFieldBlock(doc, "Primary Audience", bi.primaryAudience());
                    addFieldBlock(doc, "Current State", bi.currentAudienceState());
                    addFieldBlock(doc, "Desired State", bi.desiredAudienceState());
                    if (bi.audienceTransformation() != null) {
                        addSubHeading(doc, "Audience Transformation");
                        addAudienceTable(doc, bi.audienceTransformation());
                    }
                }

                if (bi.experiencePrinciples() != null && !bi.experiencePrinciples().isEmpty()) {
                    addSectionHeading(doc, "EXPERIENCE PRINCIPLES");
                    for (int i = 0; i < bi.experiencePrinciples().size(); i++) {
                        BigIdea.ExperiencePrinciple p = bi.experiencePrinciples().get(i);
                        addSubHeading(doc, (i + 1) + ". " + p.title());
                        addParagraph(doc, p.description(), 11, false, false, "333333");
                        addFieldBlock(doc, "Planning Implication", p.planningImplication());
                    }
                }

                if (bi.applicationGuide() != null) {
                    addSectionHeading(doc, "APPLICATION GUIDE");
                    BigIdea.ApplicationGuide g = bi.applicationGuide();
                    addFieldBlock(doc, "Pre-event Communication", g.preEventCommunication());
                    addFieldBlock(doc, "Arrival Moment", g.arrivalMoment());
                    addFieldBlock(doc, "Opening Keynote", g.openingKeynote());
                    addFieldBlock(doc, "Leadership Content", g.leadershipContent());
                    addFieldBlock(doc, "Agenda Flow", g.agenda());
                    addFieldBlock(doc, "Workshops", g.workshops());
                    addFieldBlock(doc, "Networking", g.networking());
                    addFieldBlock(doc, "Client Commitment", g.clientCommitment());
                    addFieldBlock(doc, "Awards", g.awards());
                    addFieldBlock(doc, "Visual Design", g.visualDesign());
                    addFieldBlock(doc, "Closing Moment", g.closingMoment());
                    addFieldBlock(doc, "Post-event Activation", g.postEvent());
                }

                if (bi.visualDirection() != null) {
                    addSectionHeading(doc, "VISUAL & VERBAL DIRECTION");
                    BigIdea.VisualDirection vd = bi.visualDirection();
                    addFieldBlock(doc, "Tone of Voice", vd.toneOfVoice());
                    addFieldBlock(doc, "Stage Direction", vd.stageDirection());
                    addFieldBlock(doc, "Brand Guardrails", vd.brandGuardrails());
                    if (vd.keyWords() != null && !vd.keyWords().isEmpty())
                        addFieldBlock(doc, "Key Words", String.join(", ", vd.keyWords()));
                    if (vd.visualMetaphors() != null && !vd.visualMetaphors().isEmpty())
                        addFieldBlock(doc, "Visual Metaphors", String.join(", ", vd.visualMetaphors()));
                    if (vd.thingsToAvoid() != null && !vd.thingsToAvoid().isEmpty())
                        addFieldBlock(doc, "Things to Avoid", String.join(", ", vd.thingsToAvoid()));
                }
            }

            addDivider(doc);
            addParagraph(doc, "Confidential — prepared by Eventorch. Not for external distribution.", 9, false, true, "888888");

            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            doc.write(bos);
            return bos.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("DOCX generation failed", e);
        }
    }

    @Override
    public byte[] render(ExportSectionsModel model) {
        try (XWPFDocument doc = new XWPFDocument()) {
            configureSectionDocument(doc, model);
            if (model.overview() != null) addOverview(doc, model);
            else {
            documentParagraph(doc, model.documentTitle(), "Subtitle", 11, false, "444444").setKeepNext(true);
            documentParagraph(doc, model.eventName() == null ? "Event" : model.eventName(), "Title", 24, true, "171717").setKeepNext(true);
            for (String meta : new String[]{model.dates(), model.venue(), model.statusChip()}) {
                if (meta != null && !meta.isBlank())
                    documentParagraph(doc, meta, "Normal", 10, false, "555555").setKeepNext(true);
            }
            }
            BigInteger bulletNumber = createDocumentBullets(doc);

            if (model.sections() != null) {
                int number = 0;
                for (ExportSectionsModel.Section section : model.sections()) {
                    if (section.items() == null || section.items().isEmpty()) continue;
                    XWPFParagraph heading = documentParagraph(doc, String.format("%02d  %s", ++number, section.title()),
                        "Heading1", 15, true, "000000");
                    heading.setSpacingBefore(240);
                    heading.setSpacingAfter(140);
                    heading.setKeepNext(true);
                    for (int itemIndex = 0; itemIndex < section.items().size(); itemIndex++) {
                        var item = section.items().get(itemIndex);
                        boolean tableNext = itemIndex + 1 < section.items().size() && section.items().get(itemIndex + 1).table() != null;
                        if (item.label() != null) {
                            XWPFParagraph label = documentParagraph(doc, item.label(), "Heading2", 11, true, "000000");
                            label.setSpacingBefore(100);
                            label.setSpacingAfter(60);
                            label.setKeepNext(true);
                        }
                        if (item.table() != null) {
                            documentTable(doc, item.table());
                        } else if (item.bullets() != null && !item.bullets().isEmpty()) {
                            boolean shortList = item.bullets().size() <= 8
                                && item.bullets().stream().mapToInt(String::length).sum() <= 1000;
                            for (int index = 0; index < item.bullets().size(); index++) {
                                String bullet = item.bullets().get(index);
                                XWPFParagraph paragraph = documentParagraph(doc, bullet, "Normal", 11, false, "333333");
                                paragraph.setNumID(bulletNumber);
                                paragraph.setNumILvl(BigInteger.ZERO);
                                paragraph.setIndentationLeft(300);
                                paragraph.setIndentationHanging(220);
                                paragraph.setKeepNext(shortList && index < item.bullets().size() - 1);
                            }
                        } else if (item.text() != null) {
                            for (String paragraph : item.text().split("\\R")) {
                                if (!paragraph.isBlank()) documentParagraph(doc, paragraph, "Normal", 11, false, "333333").setKeepNext(tableNext);
                            }
                        }
                    }
                }
            }

            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            doc.write(bos);
            return bos.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("DOCX generation failed", e);
        }
    }

    private void addOverview(XWPFDocument doc, ExportSectionsModel model) {
        var overview = model.overview();
        documentParagraph(doc, overview.organization() == null ? "Event planning" : overview.organization(), "Subtitle", 11, true, "000000").setSpacingAfter(400);
        documentParagraph(doc, "EVENT BRIEF", "Subtitle", 10, false, "000000");
        documentParagraph(doc, overview.title(), "Title", 26, true, "000000");
        documentParagraph(doc, model.eventCode() + " / " + model.statusChip(), "Normal", 10, false, "555555").setSpacingAfter(300);
        documentParagraph(doc, "Purpose", "Heading2", 11, true, "000000").setKeepNext(true);
        documentParagraph(doc, overview.purpose(), "Normal", 11, false, "333333").setSpacingAfter(280);
        var facts = overview.facts();
        XWPFTable snapshot = doc.createTable((facts.size() + 1) / 2, 2);
        configureTable(snapshot, List.of(50, 50));
        for (int i = 0; i < facts.size(); i++) {
            XWPFTableCell cell = snapshot.getRow(i / 2).getCell(i % 2);
            cell.setColor("F1F3F4");
            XWPFParagraph paragraph = cell.getParagraphs().getFirst();
            paragraph.setSpacingAfter(100);
            documentRun(paragraph, facts.get(i).label(), 9, false, "555555");
            paragraph = cell.addParagraph();
            paragraph.setSpacingAfter(20);
            documentRun(paragraph, facts.get(i).value(), 10, true, "000000");
        }
        var focus = documentParagraph(doc, "Review focus", "Heading2", 11, true, "000000");
        focus.setSpacingBefore(320); focus.setKeepNext(true);
        documentParagraph(doc, overview.reviewFocus(), "Normal", 10, false, "333333");
        var guide = documentParagraph(doc, "In this brief", "Heading2", 11, true, "000000");
        guide.setSpacingBefore(300); guide.setKeepNext(true);
        int half = (model.sections().size() + 1) / 2;
        XWPFTable contents = doc.createTable(half, 2);
        configureTable(contents, List.of(50, 50));
        contents.setCellMargins(40, 0, 40, 100);
        for (int i = 0; i < model.sections().size(); i++) {
            var para = contents.getRow(i % half).getCell(i / half).getParagraphs().getFirst();
            para.setSpacingAfter(0);
            documentRun(para, String.format("%02d  %s", i + 1, model.sections().get(i).title()), 9, false, "333333");
        }
        XWPFParagraph next = doc.createParagraph();
        next.setPageBreak(true); next.setSpacingAfter(0); next.setSpacingBefore(0);
    }

    private void documentTable(XWPFDocument doc, ExportSectionsModel.Table model) {
        XWPFTable table = doc.createTable(model.rows().size() + 1, model.columns().size());
        configureTable(table, model.widths());
        table.getRow(0).setRepeatHeader(true);
        for (int row = 0; row <= model.rows().size(); row++) {
            boolean header = row == 0;
            var cells = header ? model.columns() : model.rows().get(row - 1);
            // Normal records stay together; very long records can continue onto another page.
            table.getRow(row).setCantSplitRow(cells.stream().mapToInt(String::length).sum() < 2500);
            for (int col = 0; col < cells.size(); col++) {
                XWPFTableCell cell = table.getRow(row).getCell(col);
                cell.setColor(header ? "303941" : row % 2 == 1 ? "F1F3F4" : "FFFFFF");
                cell.setVerticalAlignment(XWPFTableCell.XWPFVertAlign.CENTER);
                XWPFParagraph paragraph = cell.getParagraphs().getFirst();
                paragraph.setSpacingAfter(0); paragraph.setSpacingBefore(0); paragraph.setSpacingBetween(1.2);
                documentRun(paragraph, cells.get(col), 9, header, header ? "FFFFFF" : "222222");
            }
        }
        doc.createParagraph().setSpacingAfter(60);
    }

    private void configureTable(XWPFTable table, List<Integer> widths) {
        table.setWidth(9586);
        table.setCellMargins(150, 160, 150, 160);
        var properties = table.getCTTbl().getTblPr();
        var borders = properties.isSetTblBorders() ? properties.getTblBorders() : properties.addNewTblBorders();
        // The application's document style uses spacing and shading instead of divider rules.
        borders.addNewTop().setVal(STBorder.NIL); borders.addNewBottom().setVal(STBorder.NIL);
        borders.addNewLeft().setVal(STBorder.NIL); borders.addNewRight().setVal(STBorder.NIL);
        borders.addNewInsideH().setVal(STBorder.NIL); borders.addNewInsideV().setVal(STBorder.NIL);
        properties.addNewTblLayout().setType(STTblLayoutType.FIXED);
        var grid = table.getCTTbl().getTblGrid();
        if (grid == null) grid = table.getCTTbl().addNewTblGrid();
        while (grid.sizeOfGridColArray() > 0) grid.removeGridCol(0);
        int total = widths.stream().mapToInt(Integer::intValue).sum();
        for (int col = 0; col < widths.size(); col++) {
            int width = 9586 * widths.get(col) / total;
            grid.addNewGridCol().setW(BigInteger.valueOf(width));
            for (XWPFTableRow row : table.getRows()) row.getCell(col).setWidth(Integer.toString(width));
        }
    }

    private void configureSectionDocument(XWPFDocument doc, ExportSectionsModel model) {
        setPageMargins(doc);
        CTSectPr section = doc.getDocument().getBody().getSectPr();
        CTPageSz size = section.isSetPgSz() ? section.getPgSz() : section.addNewPgSz();
        size.setW(BigInteger.valueOf(11906));
        size.setH(BigInteger.valueOf(16838));
        CTPageMar margins = section.getPgMar();
        margins.setLeft(BigInteger.valueOf(1160));
        margins.setRight(BigInteger.valueOf(1160));
        margins.setTop(BigInteger.valueOf(1280));
        margins.setBottom(BigInteger.valueOf(1040));
        margins.setHeader(BigInteger.valueOf(560));
        margins.setFooter(BigInteger.valueOf(560));
        XWPFStyles styles = doc.createStyles();
        for (String name : new String[]{"Normal", "Title", "Subtitle", "Heading1", "Heading2"}) {
            CTStyle style = CTStyle.Factory.newInstance();
            style.setStyleId(name);
            style.setType(STStyleType.PARAGRAPH);
            style.addNewName().setVal(name);
            if (name.equals("Normal")) style.setDefault(true);
            else style.addNewBasedOn().setVal("Normal");
            if (name.startsWith("Heading")) {
                style.addNewPPr().addNewOutlineLvl().setVal(BigInteger.valueOf(name.equals("Heading1") ? 0 : 1));
            }
            styles.addStyle(new XWPFStyle(style));
        }
        doc.getProperties().getCoreProperties().setTitle(model.eventName() + " - " + model.documentTitle());
        doc.getProperties().getCoreProperties().setCreator("Eventorch");

        XWPFParagraph header = doc.createHeader(HeaderFooterType.DEFAULT).createParagraph();
        header.setSpacingAfter(0);
        documentRun(header, model.overview() == null ? "Eventorch" : model.documentTitle(), 9, true, "000000");
        rightTab(header);
        documentRun(header, "\t" + (model.eventCode() == null ? "" : model.eventCode()), 9, false, "555555");
        XWPFParagraph footer = doc.createFooter(HeaderFooterType.DEFAULT).createParagraph();
        footer.setSpacingAfter(0);
        rightTab(footer);
        documentRun(footer, model.documentTitle() + (model.overview() == null ? "" : " / " + model.statusChip()) + "\tPage ", 9, false, "555555");
        pageField(footer, "PAGE");
        documentRun(footer, " of ", 9, false, "555555");
        pageField(footer, "NUMPAGES");
    }

    private XWPFParagraph documentParagraph(XWPFDocument doc, String text, String style, int size, boolean bold, String color) {
        XWPFParagraph paragraph = doc.createParagraph();
        paragraph.setStyle(style);
        paragraph.setSpacingAfter(style.equals("Title") ? 220 : 60);
        paragraph.setSpacingBetween(style.equals("Title") ? 1.12 : 1.22);
        CTPPr properties = paragraph.getCTP().getPPr();
        properties.addNewWidowControl().setVal(true);
        documentRun(paragraph, text, size, bold, color);
        return paragraph;
    }

    private void documentRun(XWPFParagraph paragraph, String text, int size, boolean bold, String color) {
        XWPFRun run = paragraph.createRun();
        run.setFontFamily("DejaVu Sans");
        run.setFontSize(size);
        run.setBold(bold);
        run.setColor(color);
        // Native tabs preserve the right-aligned page furniture in Word and LibreOffice.
        String[] parts = text.split("\t", -1);
        for (int index = 0; index < parts.length; index++) {
            if (index > 0) run.addTab();
            String[] lines = parts[index].split("\\R", -1);
            for (int line = 0; line < lines.length; line++) {
                if (line > 0) run.addBreak();
                run.setText(lines[line]);
            }
        }
    }

    private void rightTab(XWPFParagraph paragraph) {
        CTPPr properties = paragraph.getCTP().isSetPPr() ? paragraph.getCTP().getPPr() : paragraph.getCTP().addNewPPr();
        CTTabStop tab = properties.addNewTabs().addNewTab();
        tab.setVal(STTabJc.RIGHT);
        tab.setPos(BigInteger.valueOf(9586));
    }

    private void pageField(XWPFParagraph paragraph, String instruction) {
        CTSimpleField field = paragraph.getCTP().addNewFldSimple();
        field.setInstr(" " + instruction + " ");
        CTR run = field.addNewR();
        CTRPr properties = run.addNewRPr();
        properties.addNewSz().setVal(BigInteger.valueOf(18));
        properties.addNewRFonts().setAscii("DejaVu Sans");
        properties.addNewColor().setVal("555555");
        run.addNewT().setStringValue("1");
    }

    private BigInteger createDocumentBullets(XWPFDocument doc) {
        CTAbstractNum definition = CTAbstractNum.Factory.newInstance();
        definition.setAbstractNumId(BigInteger.ZERO);
        CTLvl level = definition.addNewLvl();
        level.setIlvl(BigInteger.ZERO);
        level.addNewStart().setVal(BigInteger.ONE);
        level.addNewNumFmt().setVal(STNumberFormat.BULLET);
        level.addNewLvlText().setVal("•");
        level.addNewRPr().addNewRFonts().setAscii("DejaVu Sans");
        XWPFNumbering numbering = doc.createNumbering();
        return numbering.addNum(numbering.addAbstractNum(new XWPFAbstractNum(definition)));
    }

    // ── Cover ─────────────────────────────────────────────────────────

    private void addCover(XWPFDocument doc, BigIdeaDocumentModel model, BigIdea bi) {
        addParagraph(doc, "EVENTORCH", 9, true, false, "7C3AED");
        addParagraph(doc, "The Big Idea Blueprint", 28, true, false, "111111");
        addParagraph(doc, model.eventName() != null ? model.eventName() : "Event", 20, false, false, "111111");
        String meta = buildMeta(model);
        if (!meta.isEmpty()) addParagraph(doc, meta, 11, false, false, "666666");
        if (bi != null && "APPROVED".equals(bi.status()))
            addParagraph(doc, "APPROVED", 10, true, false, "16A34A");
        addDivider(doc);
    }

    private static String buildMeta(BigIdeaDocumentModel model) {
        String meta = "";
        if (model.dates() != null) meta += model.dates();
        if (model.venue() != null) meta += (meta.isEmpty() ? "" : "   ·   ") + model.venue();
        return meta;
    }

    // ── Structural elements ───────────────────────────────────────────

    private void addSectionHeading(XWPFDocument doc, String text) {
        XWPFParagraph para = doc.createParagraph();
        para.setSpacingBefore(400);
        para.setSpacingAfter(120);
        addBottomBorder(para, "CCCCCC", 4);
        XWPFRun run = para.createRun();
        run.setText(text);
        run.setBold(true);
        run.setFontSize(12);
        run.setColor("333333");
        run.setFontFamily("Calibri");
    }

    private void addSubHeading(XWPFDocument doc, String text) {
        if (text == null || text.isBlank()) return;
        XWPFParagraph para = doc.createParagraph();
        para.setSpacingBefore(240);
        para.setSpacingAfter(80);
        XWPFRun run = para.createRun();
        run.setText(text);
        run.setBold(true);
        run.setFontSize(11);
        run.setColor("222222");
        run.setFontFamily("Calibri");
    }

    private void addFieldBlock(XWPFDocument doc, String label, String value) {
        if (value == null || value.isBlank()) return;
        XWPFParagraph para = doc.createParagraph();
        para.setSpacingBefore(100);
        para.setSpacingAfter(60);
        XWPFRun labelRun = para.createRun();
        labelRun.setText(label + ": ");
        labelRun.setBold(true);
        labelRun.setFontSize(10);
        labelRun.setColor("555555");
        labelRun.setFontFamily("Calibri");
        XWPFRun valueRun = para.createRun();
        valueRun.setText(value);
        valueRun.setFontSize(11);
        valueRun.setColor("111111");
        valueRun.setFontFamily("Calibri");
    }

    private void addParagraph(XWPFDocument doc, String text, int fontSize, boolean bold, boolean italic, String hexColor) {
        if (text == null || text.isBlank()) return;
        XWPFParagraph para = doc.createParagraph();
        para.setSpacingAfter(100);
        XWPFRun run = para.createRun();
        run.setText(text);
        run.setBold(bold);
        run.setItalic(italic);
        run.setFontSize(fontSize);
        run.setColor(hexColor);
        run.setFontFamily("Calibri");
    }

    private void addDivider(XWPFDocument doc) {
        XWPFParagraph para = doc.createParagraph();
        para.setSpacingBefore(200);
        para.setSpacingAfter(200);
        addBottomBorder(para, "CCCCCC", 6);
    }

    private void addAudienceTable(XWPFDocument doc, BigIdea.AudienceTransformation t) {
        XWPFTable table = doc.createTable(4, 3);
        table.setWidth("100%");

        setCellContent(table, 0, 0, "Dimension", true, "F0F0F5");
        setCellContent(table, 0, 1, "Before",    true, "F0F0F5");
        setCellContent(table, 0, 2, "After",      true, "F0F0F5");

        String[][] data = {
            {"Think", safe(t.thinkBefore()), safe(t.thinkAfter())},
            {"Feel",  safe(t.feelBefore()),  safe(t.feelAfter())},
            {"Do",    safe(t.doBefore()),    safe(t.doAfter())},
        };
        for (int i = 0; i < data.length; i++) {
            setCellContent(table, i + 1, 0, data[i][0], true, null);
            setCellContent(table, i + 1, 1, data[i][1], false, null);
            setCellContent(table, i + 1, 2, data[i][2], false, null);
        }

        XWPFParagraph spacing = doc.createParagraph();
        spacing.setSpacingAfter(120);
    }

    private void setCellContent(XWPFTable table, int row, int col, String text, boolean bold, String bgHex) {
        XWPFTableCell cell = table.getRow(row).getCell(col);
        if (bgHex != null) {
            CTTcPr tcPr = cell.getCTTc().isSetTcPr()
                ? cell.getCTTc().getTcPr()
                : cell.getCTTc().addNewTcPr();
            CTShd shd = tcPr.isSetShd() ? tcPr.getShd() : tcPr.addNewShd();
            shd.setVal(STShd.CLEAR);
            shd.setColor("auto");
            shd.setFill(bgHex);
        }
        XWPFParagraph para = cell.getParagraphs().get(0);
        XWPFRun run = para.createRun();
        run.setText(text);
        run.setBold(bold);
        run.setFontSize(10);
        run.setFontFamily("Calibri");
    }

    // ── Utilities ─────────────────────────────────────────────────────

    private static void setPageMargins(XWPFDocument doc) {
        CTSectPr sectPr = doc.getDocument().getBody().isSetSectPr()
            ? doc.getDocument().getBody().getSectPr()
            : doc.getDocument().getBody().addNewSectPr();
        CTPageMar pageMar = sectPr.isSetPgMar() ? sectPr.getPgMar() : sectPr.addNewPgMar();
        pageMar.setLeft(BigInteger.valueOf(1134));
        pageMar.setRight(BigInteger.valueOf(1134));
        pageMar.setTop(BigInteger.valueOf(1418));
        pageMar.setBottom(BigInteger.valueOf(1134));
    }

    private static void addBottomBorder(XWPFParagraph para, String color, int size) {
        CTPPr ppr = para.getCTP().isSetPPr() ? para.getCTP().getPPr() : para.getCTP().addNewPPr();
        CTPBdr bdr = ppr.isSetPBdr() ? ppr.getPBdr() : ppr.addNewPBdr();
        CTBorder bottom = bdr.isSetBottom() ? bdr.getBottom() : bdr.addNewBottom();
        bottom.setVal(STBorder.SINGLE);
        bottom.setSpace(BigInteger.ONE);
        bottom.setSz(BigInteger.valueOf(size));
        bottom.setColor(color);
    }

    private static String safe(String s) {
        return s != null ? s : "—";
    }
}
