import csv
import io
from datetime import datetime
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle


def _format_inr(val: float) -> str:
    if val is None:
        return "Rs. 0.00"
    is_neg = val < 0
    val = abs(val)
    parts = f"{val:.2f}".split(".")
    integer_part, decimal_part = parts[0], parts[1]
    if len(integer_part) <= 3:
        formatted = integer_part
    else:
        last_three = integer_part[-3:]
        remaining = integer_part[:-3]
        groups = []
        while len(remaining) > 2:
            groups.insert(0, remaining[-2:])
            remaining = remaining[:-2]
        if remaining:
            groups.insert(0, remaining)
        groups.append(last_three)
        formatted = ",".join(groups)
    res = f"Rs. {formatted}.{decimal_part}"
    return f"-{res}" if is_neg else res


def generate_daily_entries_csv(entries: list, title_subtitle: str) -> bytes:
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Venner Hisab - Daily Entry Report", title_subtitle])
    writer.writerow([
        "Entry ID",
        "Date",
        "Platform",
        "Account",
        "Entry Type",
        "Amount (INR)",
        "Note",
        "Attachments",
        "Created At",
    ])

    totals = {"DISPATCH": 0.0, "RETURN": 0.0, "PAYMENT": 0.0, "UPAD": 0.0}

    for entry in entries:
        acc_name = entry.account.name if entry.account else f"Account #{entry.account_id}"
        acc_platform = entry.account.platform if entry.account else "-"
        att_names = ", ".join(att.filename for att in (entry.attachments or [])) or "-"
        if entry.entry_type in totals:
            totals[entry.entry_type] += entry.amount or 0.0

        writer.writerow([
            entry.id,
            entry.entry_date.isoformat() if entry.entry_date else "",
            acc_platform,
            acc_name,
            entry.entry_type,
            f"{entry.amount:.2f}",
            entry.note or "",
            att_names,
            entry.created_at.strftime("%Y-%m-%d %H:%M") if entry.created_at else "",
        ])

    net_flow = totals['DISPATCH'] - totals['RETURN'] - totals['PAYMENT'] - totals['UPAD']
    writer.writerow([])
    writer.writerow(["Total Dispatch", f"{totals['DISPATCH']:.2f}"])
    writer.writerow(["Total Return", f"{totals['RETURN']:.2f}"])
    writer.writerow(["Total Payment", f"{totals['PAYMENT']:.2f}"])
    writer.writerow(["Total Upad", f"{totals['UPAD']:.2f}"])
    writer.writerow(["Net Flow", f"{net_flow:.2f}"])

    return output.getvalue().encode("utf-8-sig")


def generate_daily_entries_pdf(entries: list, title_subtitle: str) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        leftMargin=28,
        rightMargin=28,
        topMargin=28,
        bottomMargin=28,
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "DailyTitle",
        parent=styles["Heading1"],
        fontSize=16,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=4,
    )
    sub_style = ParagraphStyle(
        "DailySub",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=colors.HexColor("#475569"),
        spaceAfter=12,
    )
    cell_style = ParagraphStyle(
        "DailyCell",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor("#1E293B"),
    )

    elements = [
        Paragraph("Venner Hisab — Daily Entry Report", title_style),
        Paragraph(
            f"{title_subtitle} &nbsp;|&nbsp; Generated: {datetime.now().strftime('%d %b %Y, %I:%M %p')}",
            sub_style,
        ),
    ]

    total_dispatch = sum((e.amount or 0.0) for e in entries if e.entry_type == "DISPATCH")
    total_return = sum((e.amount or 0.0) for e in entries if e.entry_type == "RETURN")
    total_payment = sum((e.amount or 0.0) for e in entries if e.entry_type == "PAYMENT")
    total_upad = sum((e.amount or 0.0) for e in entries if e.entry_type == "UPAD")
    net_flow = total_dispatch - total_return - total_payment - total_upad

    summary_data = [[
        f"Entries: {len(entries)}",
        f"Dispatch: {_format_inr(total_dispatch)}",
        f"Return: {_format_inr(total_return)}",
        f"Payment: {_format_inr(total_payment)}",
        f"Upad: {_format_inr(total_upad)}",
        f"Net Flow: {_format_inr(net_flow)}",
    ]]
    summary_table = Table(summary_data, colWidths=[74, 138, 134, 134, 134, 156])
    summary_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
        ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#CBD5E1")),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("TEXTCOLOR", (1, 0), (1, 0), colors.HexColor("#047857")),
        ("TEXTCOLOR", (2, 0), (2, 0), colors.HexColor("#B45309")),
        ("TEXTCOLOR", (3, 0), (3, 0), colors.HexColor("#4338CA")),
        ("TEXTCOLOR", (4, 0), (4, 0), colors.HexColor("#7E22CE")),
        ("TEXTCOLOR", (5, 0), (5, 0), colors.HexColor("#0F172A")),
        ("PADDING", (0, 0), (-1, -1), 7),
    ]))
    elements.append(summary_table)
    elements.append(Spacer(1, 14))

    rows = [[
        "Date",
        "Platform",
        "Account",
        "Entry Type",
        "Amount",
        "Attachments",
        "Note",
    ]]

    for entry in entries:
        acc_name = entry.account.name if entry.account else f"Account #{entry.account_id}"
        acc_platform = entry.account.platform if entry.account else "-"
        att_count = len(entry.attachments or [])
        att_text = f"{att_count} file(s)" if att_count else "-"
        rows.append([
            entry.entry_date.strftime("%d %b %Y") if entry.entry_date else "-",
            acc_platform,
            Paragraph(acc_name, cell_style),
            entry.entry_type,
            _format_inr(entry.amount or 0.0),
            att_text,
            Paragraph((entry.note or "-").replace("\n", "<br/>"), cell_style),
        ])

    if len(rows) == 1:
        rows.append(["-", "-", "No daily entries found for the selected filter.", "-", "-", "-", "-"])

    table = Table(rows, colWidths=[72, 68, 130, 72, 92, 70, 266], repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E293B")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 9),
        ("FONTSIZE", (0, 1), (-1, -1), 8.5),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ALIGN", (4, 1), (4, -1), "RIGHT"),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.append(table)

    doc.build(elements)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
