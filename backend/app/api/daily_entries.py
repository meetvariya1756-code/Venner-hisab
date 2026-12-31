import os
import uuid
from datetime import date, datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile
from sqlalchemy import extract, func
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.database import get_db
from app.models.daily_entry import DailyEntryAccount, DailyEntry, DailyEntryAttachment
from app.schemas.schemas import (
    DailyEntryAccountCreate,
    DailyEntryAccountSummaryOut,
    DailyEntryAttachmentOut,
    DailyEntryOut,
    DailyEntrySummaryResponse,
)
from app.services.daily_entry_report_service import (
    generate_daily_entries_csv,
    generate_daily_entries_pdf,
)

router = APIRouter(prefix="/daily-entries", tags=["Daily Entries"])

DAILY_ENTRY_DIR = os.path.join(settings.UPLOAD_DIR, "daily_entries")
os.makedirs(DAILY_ENTRY_DIR, exist_ok=True)

VALID_ENTRY_TYPES = {"DISPATCH", "RETURN", "PAYMENT", "UPAD"}
DEFAULT_CATEGORY_MAP = {
    "DISPATCH": "YOU'LL GET",
    "RETURN": "YOU'LL GIVE",
    "PAYMENT": "YOU'LL GIVE",
    "UPAD": "YOU'LL GIVE",
}


def _serialize_attachment(att: DailyEntryAttachment) -> DailyEntryAttachmentOut:
    return DailyEntryAttachmentOut(
        id=att.id,
        daily_entry_id=att.daily_entry_id,
        filename=att.filename,
        content_type=att.content_type or "application/octet-stream",
        file_size=att.file_size or 0,
        file_url=f"/api/daily-entries/attachments/{att.id}",
        created_at=att.created_at,
    )


def _serialize_entry(entry: DailyEntry) -> DailyEntryOut:
    return DailyEntryOut(
        id=entry.id,
        account_id=entry.account_id,
        account_name=entry.account.name if entry.account else None,
        account_holder=entry.account.account_holder if entry.account else None,
        entry_date=entry.entry_date,
        entry_type=entry.entry_type,
        balance_category=entry.balance_category,
        amount=entry.amount,
        note=entry.note,
        created_by_user_id=entry.created_by_user_id,
        created_at=entry.created_at,
        updated_at=entry.updated_at,
        attachments=[_serialize_attachment(att) for att in (entry.attachments or [])],
    )


@router.get("/summary", response_model=DailyEntrySummaryResponse)
def get_daily_entries_summary(
    entry_date: Optional[date] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(DailyEntry)
    if entry_date:
        query = query.filter(DailyEntry.entry_date == entry_date)
    entries = query.all()

    total_get = sum((e.amount or 0.0) for e in entries if e.balance_category == "YOU'LL GET")
    total_give = sum((e.amount or 0.0) for e in entries if e.balance_category == "YOU'LL GIVE")
    accounts_count = db.query(func.count(DailyEntryAccount.id)).scalar() or 0

    return DailyEntrySummaryResponse(
        total_you_will_get=round(total_get, 2),
        total_you_will_give=round(total_give, 2),
        accounts_count=accounts_count,
        entries_count=len(entries),
    )


@router.post("/accounts", response_model=DailyEntryAccountSummaryOut)
def create_daily_entry_account(
    payload: DailyEntryAccountCreate,
    db: Session = Depends(get_db),
):
    platform_clean = payload.platform.strip()
    if not platform_clean:
        raise HTTPException(status_code=400, detail="Platform is required")
    name_clean = payload.name.strip()
    if not name_clean:
        raise HTTPException(status_code=400, detail="Account name is required")

    acc = DailyEntryAccount(
        platform=platform_clean,
        name=name_clean,
        account_holder=payload.account_holder.strip() if payload.account_holder and payload.account_holder.strip() else None,
        created_at=datetime.now(),
    )
    db.add(acc)
    db.commit()
    db.refresh(acc)
    return DailyEntryAccountSummaryOut(
        id=acc.id,
        name=acc.name,
        account_holder=acc.account_holder,
        platform=acc.platform,
    )


@router.get("/accounts", response_model=List[DailyEntryAccountSummaryOut])
def get_daily_entry_accounts(
    entry_date: Optional[date] = Query(None, description="Optional date to show date-specific totals"),
    db: Session = Depends(get_db),
):
    accounts = db.query(DailyEntryAccount).order_by(DailyEntryAccount.name.asc()).all()
    all_entries = db.query(DailyEntry).all()

    by_account: dict[int, list[DailyEntry]] = {}
    for entry in all_entries:
        by_account.setdefault(entry.account_id, []).append(entry)

    result: List[DailyEntryAccountSummaryOut] = []
    for acc in accounts:
        acc_entries = by_account.get(acc.id, [])
        total_get = sum((e.amount or 0.0) for e in acc_entries if e.balance_category == "YOU'LL GET")
        total_give = sum((e.amount or 0.0) for e in acc_entries if e.balance_category == "YOU'LL GIVE")
        net = total_get - total_give
        status_label = "YOU'LL GET" if net >= 0 else "YOU'LL GIVE"

        date_entries = [e for e in acc_entries if entry_date and e.entry_date == entry_date]
        dispatch_total = sum((e.amount or 0.0) for e in date_entries if e.entry_type == "DISPATCH")
        return_total = sum((e.amount or 0.0) for e in date_entries if e.entry_type == "RETURN")
        payment_total = sum((e.amount or 0.0) for e in date_entries if e.entry_type == "PAYMENT")

        result.append(
            DailyEntryAccountSummaryOut(
                id=acc.id,
                name=acc.name,
                account_holder=acc.account_holder,
                platform=acc.platform,
                total_you_will_get=round(total_get, 2),
                total_you_will_give=round(total_give, 2),
                net_balance=round(net, 2),
                status=status_label,
                entries_count=len(acc_entries),
                date_entries_count=len(date_entries),
                dispatch_total=round(dispatch_total, 2),
                return_total=round(return_total, 2),
                payment_total=round(payment_total, 2),
            )
        )

    return result


@router.get("", response_model=List[DailyEntryOut])
def list_daily_entries(
    account_id: Optional[int] = Query(None),
    entry_date: Optional[date] = Query(None),
    entry_type: Optional[str] = Query(None),
    month: Optional[str] = Query(None, description="YYYY-MM"),
    year: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(DailyEntry).options(
        joinedload(DailyEntry.account),
        joinedload(DailyEntry.attachments),
    )

    if account_id is not None:
        query = query.filter(DailyEntry.account_id == account_id)
    if entry_date is not None:
        query = query.filter(DailyEntry.entry_date == entry_date)
    if entry_type:
        query = query.filter(DailyEntry.entry_type == entry_type.upper())
    if month:
        try:
            y_str, m_str = month.split("-")
            query = query.filter(
                extract("year", DailyEntry.entry_date) == int(y_str),
                extract("month", DailyEntry.entry_date) == int(m_str),
            )
        except ValueError:
            raise HTTPException(status_code=400, detail="month must be in YYYY-MM format")
    if year is not None:
        query = query.filter(extract("year", DailyEntry.entry_date) == year)

    entries = query.order_by(DailyEntry.entry_date.desc(), DailyEntry.id.desc()).all()
    return [_serialize_entry(e) for e in entries]


@router.post("", response_model=DailyEntryOut)
async def create_daily_entry(
    account_id: int = Form(...),
    entry_date: date = Form(...),
    entry_type: str = Form(...),
    amount: float = Form(0.0),
    balance_category: Optional[str] = Form(None),
    note: Optional[str] = Form(None),
    files: List[UploadFile] = File(default=[]),
    db: Session = Depends(get_db),
):
    account = db.query(DailyEntryAccount).filter(DailyEntryAccount.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")

    normalized_type = entry_type.strip().upper()
    if normalized_type not in VALID_ENTRY_TYPES:
        raise HTTPException(status_code=400, detail="entry_type must be DISPATCH, RETURN, or PAYMENT")

    if amount < 0:
        raise HTTPException(status_code=400, detail="Amount cannot be negative")

    if not balance_category or balance_category.strip().upper() not in {"YOU'LL GET", "YOU'LL GIVE"}:
        resolved_category = DEFAULT_CATEGORY_MAP[normalized_type]
    else:
        resolved_category = balance_category.strip().upper()

    now = datetime.now()
    entry = DailyEntry(
        account_id=account_id,
        entry_date=entry_date,
        entry_type=normalized_type,
        balance_category=resolved_category,
        amount=round(float(amount), 2),
        note=note.strip() if note and note.strip() else None,
        created_at=now,
        updated_at=now,
    )
    db.add(entry)
    db.flush()

    for upload in files or []:
        raw_bytes = await upload.read()
        if not raw_bytes:
            continue
        safe_name = upload.filename or f"attachment-{uuid.uuid4().hex[:8]}.png"
        ext = os.path.splitext(safe_name)[1] or ".bin"
        disk_name = f"de_{entry.id}_{uuid.uuid4().hex[:8]}{ext}"
        disk_path = os.path.join(DAILY_ENTRY_DIR, disk_name)
        with open(disk_path, "wb") as f:
            f.write(raw_bytes)

        att = DailyEntryAttachment(
            daily_entry_id=entry.id,
            filename=safe_name,
            content_type=upload.content_type or "application/octet-stream",
            file_size=len(raw_bytes),
            file_path=disk_path,
            file_data=raw_bytes,
            created_at=now,
        )
        db.add(att)

    db.commit()
    saved = (
        db.query(DailyEntry)
        .options(joinedload(DailyEntry.account), joinedload(DailyEntry.attachments))
        .filter(DailyEntry.id == entry.id)
        .first()
    )
    return _serialize_entry(saved)


@router.delete("/{entry_id}")
def delete_daily_entry(entry_id: int, db: Session = Depends(get_db)):
    entry = db.query(DailyEntry).options(joinedload(DailyEntry.attachments)).filter(DailyEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Daily entry not found")

    for att in entry.attachments:
        if att.file_path and os.path.exists(att.file_path):
            try:
                os.remove(att.file_path)
            except OSError:
                pass

    db.delete(entry)
    db.commit()
    return {"success": True, "deleted_id": entry_id}


@router.get("/attachments/{attachment_id}")
def get_daily_entry_attachment(attachment_id: int, db: Session = Depends(get_db)):
    att = db.query(DailyEntryAttachment).filter(DailyEntryAttachment.id == attachment_id).first()
    if not att:
        raise HTTPException(status_code=404, detail="Attachment not found")

    data = att.file_data
    if data is None and att.file_path and os.path.exists(att.file_path):
        with open(att.file_path, "rb") as f:
            data = f.read()

    if data is None:
        raise HTTPException(status_code=404, detail="Attachment file data missing")

    return Response(
        content=data,
        media_type=att.content_type or "application/octet-stream",
        headers={"Content-Disposition": f'inline; filename="{att.filename}"'},
    )


@router.delete("/attachments/{attachment_id}")
def delete_daily_entry_attachment(attachment_id: int, db: Session = Depends(get_db)):
    att = db.query(DailyEntryAttachment).filter(DailyEntryAttachment.id == attachment_id).first()
    if not att:
        raise HTTPException(status_code=404, detail="Attachment not found")

    if att.file_path and os.path.exists(att.file_path):
        try:
            os.remove(att.file_path)
        except OSError:
            pass

    db.delete(att)
    db.commit()
    return {"success": True, "deleted_id": attachment_id}


@router.get("/report")
def download_daily_entries_report(
    filter_type: str = Query("all", description="account, all, date, month, year"),
    platform: Optional[str] = Query(None, description="Meesho, Flipkart, or empty for all"),
    account_id: Optional[int] = Query(None),
    entry_date: Optional[date] = Query(None),
    month: Optional[str] = Query(None, description="YYYY-MM"),
    year: Optional[int] = Query(None),
    format: str = Query("pdf", description="pdf or csv"),
    db: Session = Depends(get_db),
):
    query = db.query(DailyEntry).join(DailyEntry.account).options(
        joinedload(DailyEntry.account),
        joinedload(DailyEntry.attachments),
    )

    f_type = filter_type.strip().lower()
    platform_clean = platform.strip() if platform and platform.strip() else None
    if platform_clean:
        query = query.filter(DailyEntryAccount.platform.ilike(platform_clean))

    subtitle = "All Accounts"

    if f_type == "account":
        if not account_id:
            raise HTTPException(status_code=400, detail="account_id is required for Account-wise download")
        acc = db.query(DailyEntryAccount).filter(DailyEntryAccount.id == account_id).first()
        if not acc:
            raise HTTPException(status_code=404, detail="Account not found")
        query = query.filter(DailyEntry.account_id == account_id)
        subtitle = f"Account: {acc.name} ({acc.platform})"
    elif f_type == "date":
        if not entry_date:
            raise HTTPException(status_code=400, detail="entry_date is required for Date-wise download")
        query = query.filter(DailyEntry.entry_date == entry_date)
        subtitle = f"Date: {entry_date.strftime('%d %b %Y')}"
    elif f_type == "month":
        if not month:
            raise HTTPException(status_code=400, detail="month (YYYY-MM) is required for Month-wise download")
        try:
            y_str, m_str = month.split("-")
            y_int, m_int = int(y_str), int(m_str)
        except ValueError:
            raise HTTPException(status_code=400, detail="month must be in YYYY-MM format")
        query = query.filter(
            extract("year", DailyEntry.entry_date) == y_int,
            extract("month", DailyEntry.entry_date) == m_int,
        )
        subtitle = f"Month: {datetime(y_int, m_int, 1).strftime('%B %Y')}"
    elif f_type == "year":
        if not year:
            raise HTTPException(status_code=400, detail="year is required for Year-wise download")
        query = query.filter(extract("year", DailyEntry.entry_date) == year)
        subtitle = f"Year: {year}"
    elif f_type == "all":
        subtitle = "All Accounts & All Dates"
    else:
        raise HTTPException(status_code=400, detail="Invalid filter_type")

    if platform_clean and f_type != "account":
        subtitle = f"Platform: {platform_clean} | {subtitle}"

    entries = query.order_by(DailyEntry.entry_date.desc(), DailyEntry.id.desc()).all()
    stamp = datetime.now().strftime("%Y%m%d_%H%M")

    if format.strip().lower() == "csv":
        csv_bytes = generate_daily_entries_csv(entries, subtitle)
        return Response(
            content=csv_bytes,
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="daily_entries_{f_type}_{stamp}.csv"'},
        )

    pdf_bytes = generate_daily_entries_pdf(entries, subtitle)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="daily_entries_{f_type}_{stamp}.pdf"'},
    )
