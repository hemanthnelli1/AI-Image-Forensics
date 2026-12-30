"""
AI Image Forensics Platform - report.py
Generate a polished, well-organized PDF forensic analysis report.
"""

import json
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import Image as PILImage
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    BaseDocTemplate,
    PageTemplate,
    Frame,
    Table,
    TableStyle,
    Paragraph,
    Spacer,
    Image as RLImage,
    KeepTogether,
)

from config import Config

Config.create_directories()

# ------------------------------------------------------------------
# Brand palette (mirrors the TrueLens web dashboard)
# ------------------------------------------------------------------
INK = colors.HexColor("#15131a")
MUTED = colors.HexColor("#726d68")
ACCENT = colors.HexColor("#ff2b3d")     # metadata / prediction
ACCENT_CYAN = colors.HexColor("#1690a8")  # texture
ACCENT_AMBER = colors.HexColor("#b9790a")  # compression
ACCENT_PURPLE = colors.HexColor("#7a3fce")  # visual evidence
SUCCESS = colors.HexColor("#1f9d68")
PANEL_BG = colors.HexColor("#f7f5f3")
ROW_ALT = colors.HexColor("#f0ede9")
BORDER = colors.HexColor("#d9d3cd")
HEADER_BG = colors.HexColor("#15131a")

PAGE_W, PAGE_H = A4
MARGIN = 20 * mm
CONTENT_W = PAGE_W - (2 * MARGIN)

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(
    name="ReportTitle", fontName="Helvetica-Bold", fontSize=22,
    leading=26, textColor=INK, spaceAfter=2,
))
styles.add(ParagraphStyle(
    name="ReportSubtitle", fontName="Helvetica", fontSize=9.5,
    leading=13, textColor=MUTED,
))
styles.add(ParagraphStyle(
    name="SectionTitle", fontName="Helvetica-Bold", fontSize=12,
    leading=15, textColor=INK,
))
styles.add(ParagraphStyle(
    name="CellLabel", fontName="Helvetica-Bold", fontSize=7.6,
    leading=10, textColor=MUTED,
))
styles.add(ParagraphStyle(
    name="CellValue", fontName="Courier", fontSize=8.4,
    leading=11, textColor=INK, wordWrap="CJK",
))
styles.add(ParagraphStyle(
    name="VerdictLabelSmall", fontName="Helvetica-Bold", fontSize=7.4,
    leading=10, textColor=MUTED,
))
styles.add(ParagraphStyle(
    name="ImageCaption", fontName="Helvetica-Bold", fontSize=8.6,
    leading=12, textColor=INK, alignment=TA_CENTER,
))
styles.add(ParagraphStyle(
    name="NotAvailable", fontName="Helvetica-Oblique", fontSize=8.6,
    leading=12, textColor=MUTED,
))


def _esc(value):
    return escape(str(value))


def _load_json(path):
    if not path:
        return {}
    p = Path(path)
    if not p.exists():
        return {}
    with open(p, "r", encoding="utf-8") as f:
        return json.load(f)


# ------------------------------------------------------------------
# Building blocks
# ------------------------------------------------------------------
def _section_header(title, accent):
    """A colored accent bar + heading, matching the site's section style."""
    bar = Table([[""]], colWidths=[4], rowHeights=[16])
    bar.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), accent),
        ("LINEBELOW", (0, 0), (-1, -1), 0, colors.white),
    ]))
    head = Table(
        [[bar, Paragraph(_esc(title).upper(), styles["SectionTitle"])]],
        colWidths=[8, CONTENT_W - 8],
    )
    head.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (1, 0), (1, 0), 8),
        ("LEFTPADDING", (0, 0), (0, 0), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))
    return head



def _kv_table(data):
    rows = [[
        Paragraph("FIELD", styles["CellLabel"]),
        Paragraph("VALUE", styles["CellLabel"]),
    ]]
    for k, v in data.items():
        if isinstance(v, (list, dict)):
            v = json.dumps(v, indent=2)
        label = _esc(str(k).replace("_", " ").title())
        # Truncate plain text so line breaks and escaped entities stay intact.
        value = str(v)
        if len(value) > 300:
            value = value[:300] + "... (truncated)"
        value = _esc(value).replace("\n", "<br/>")
        rows.append([
            Paragraph(label, styles["CellLabel"]),
            Paragraph(value, styles["CellValue"]),
        ])

    col_label_w = 45 * mm
    t = Table(rows, colWidths=[col_label_w, CONTENT_W - col_label_w], repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), INK),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, ROW_ALT]),
        ("GRID", (0, 0), (-1, -1), 0.6, BORDER),
        ("BOX", (0, 0), (-1, -1), 0.9, BORDER),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    return t


def add_section(story, title, data, accent=ACCENT):
    story.append(_section_header(title, accent))
    story.append(Spacer(1, 8))
    if not data:
        story.append(Paragraph("Not available for this image.", styles["NotAvailable"]))
    else:
        story.append(_kv_table(data))
    story.append(Spacer(1, 22))


def _verdict_box(prediction, confidence):
    is_fake = str(prediction).strip().lower() in (
        "fake", "ai generated image", "ai generated", "ai-generated", "synthetic",
    )
    accent = ACCENT if is_fake else SUCCESS
    conf_pct = confidence * 100 if confidence <= 1 else confidence

    def stat_cell(label, value, value_color=INK, size=15):
        inner = Table(
            [
                [Paragraph(label.upper(), styles["VerdictLabelSmall"])],
                [Paragraph(
                    _esc(value),
                    ParagraphStyle(
                        f"vv-{label}", fontName="Helvetica-Bold",
                        fontSize=size, leading=size + 3, textColor=value_color,
                    ),
                )],
            ],
            colWidths=[CONTENT_W / 3 - 16],
        )
        inner.setStyle(TableStyle([
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 1),
            ("BOTTOMPADDING", (0, 1), (-1, 1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, 0), 4),
        ]))
        return inner

    outer = Table(
        [[
            stat_cell("Prediction", str(prediction).upper(), accent),
            stat_cell("Confidence", f"{conf_pct:.2f}%", accent),
            stat_cell("Status", "Complete", INK),
        ]],
        colWidths=[CONTENT_W / 3] * 3,
    )
    outer.setStyle(TableStyle([
        ("BOX", (0, 0), (-1, -1), 1, BORDER),
        ("LINEBEFORE", (0, 0), (0, -1), 4, accent),
        ("LINEAFTER", (0, 0), (0, -1), 0.6, BORDER),
        ("LINEAFTER", (1, 0), (1, -1), 0.6, BORDER),
        ("BACKGROUND", (0, 0), (-1, -1), PANEL_BG),
        ("LEFTPADDING", (0, 0), (-1, -1), 18),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 14),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 14),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    return outer


def _scaled_image(img_path, max_width, max_height):
    try:
        with PILImage.open(img_path) as im:
            iw, ih = im.size
    except Exception:
        iw, ih = max_width, max_height
    ratio = min(max_width / iw, max_height / ih)
    return RLImage(str(img_path), width=iw * ratio, height=ih * ratio)


def _framed_image(title, img_path, accent, max_width=CONTENT_W, max_height=125 * mm):
    img = _scaled_image(img_path, max_width, max_height)
    cap = Paragraph(_esc(title).upper(), styles["ImageCaption"])
    t = Table([[img], [cap]], colWidths=[max_width])
    t.setStyle(TableStyle([
        ("BOX", (0, 0), (-1, -1), 1, BORDER),
        ("LINEABOVE", (0, 1), (-1, 1), 2, accent),
        ("BACKGROUND", (0, 0), (-1, 0), colors.white),
        ("BACKGROUND", (0, 1), (-1, 1), PANEL_BG),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("TOPPADDING", (0, 0), (-1, 0), 12),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 12),
        ("TOPPADDING", (0, 1), (-1, 1), 8),
        ("BOTTOMPADDING", (0, 1), (-1, 1), 10),
    ]))
    return t


def _header_footer(canvas, doc):
    canvas.saveState()

    header_h = 18 * mm
    canvas.setFillColor(HEADER_BG)
    canvas.rect(0, PAGE_H - header_h, PAGE_W, header_h, fill=1, stroke=0)

    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica-Bold", 13)
    canvas.drawString(MARGIN, PAGE_H - 11.5 * mm, "TRUELENS")

    canvas.setFillColor(colors.HexColor("#cfcac6"))
    canvas.setFont("Helvetica", 7.6)
    canvas.drawRightString(
        PAGE_W - MARGIN, PAGE_H - 11.5 * mm, "FORENSIC IMAGE ANALYSIS REPORT"
    )

    canvas.setFillColor(ACCENT)
    canvas.rect(0, PAGE_H - header_h - 1.1 * mm, PAGE_W, 1.1 * mm, fill=1, stroke=0)

    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.6)
    canvas.line(MARGIN, 16 * mm, PAGE_W - MARGIN, 16 * mm)

    canvas.setFillColor(MUTED)
    canvas.setFont("Helvetica", 7.4)
    canvas.drawString(MARGIN, 11 * mm, "Generated by TrueLens \u2014 AI Image Forensics Platform")
    canvas.drawRightString(PAGE_W - MARGIN, 11 * mm, f"Page {doc.page}")

    canvas.restoreState()


# ------------------------------------------------------------------
# Main entry point
# ------------------------------------------------------------------
def generate_report(
    image_path,
    prediction,
    confidence,
    metadata_json=None,
    texture_json=None,
    compression_json=None,
    gradcam_image=None,
    fft_image=None,
    ela_image=None,
):
    output_pdf = Config.REPORTS_DIR / (
        Path(image_path).stem + "_Forensics_Report.pdf"
    )

    doc = BaseDocTemplate(
        str(output_pdf),
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=26 * mm,
        bottomMargin=22 * mm,
        title="AI Image Forensics Report",
    )
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="main")
    doc.addPageTemplates([PageTemplate(id="main", frames=[frame], onPage=_header_footer)])

    story = []

    story.append(Paragraph("AI Image Forensics Report", styles["ReportTitle"]))
    story.append(Paragraph(
        f"IMAGE FILE &mdash; {_esc(Path(image_path).name)}",
        styles["ReportSubtitle"],
    ))
    story.append(Spacer(1, 16))

    story.append(_verdict_box(prediction, confidence))
    story.append(Spacer(1, 24))

    # add_section(story, "Metadata", _load_json(metadata_json), ACCENT)
    add_section(story, "Texture Analysis", _load_json(texture_json), ACCENT_CYAN)
    add_section(story, "Compression Analysis", _load_json(compression_json), ACCENT_AMBER)

    images = [
        (title, img) for title, img in [
            ("Grad-CAM \u2014 Model Explainability", gradcam_image),
            ("FFT \u2014 Frequency Domain Analysis", fft_image),
            ("Error Level Analysis (ELA)", ela_image),
        ]
        if img and Path(img).exists()
    ]

    if images:
        story.append(_section_header("Visual Evidence", ACCENT_PURPLE))
        story.append(Spacer(1, 10))
        for title, img in images:
            story.append(KeepTogether([
                _framed_image(title, img, ACCENT_PURPLE),
                Spacer(1, 18),
            ]))

    doc.build(story)
    return output_pdf


if __name__ == "__main__":
    report = generate_report(
        image_path="sample.jpg",
        prediction="AI Generated",
        confidence=0.9812,
    )
    print("Report generated:", report)