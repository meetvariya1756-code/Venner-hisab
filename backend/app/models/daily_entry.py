from datetime import datetime
from sqlalchemy import Column, Integer, Float, String, Text, Date, DateTime, ForeignKey, LargeBinary
from sqlalchemy.orm import relationship
from app.core.database import Base


class DailyEntryAccount(Base):
    __tablename__ = "daily_entry_accounts"

    id = Column(Integer, primary_key=True, index=True)
    platform = Column(String(50), nullable=False, index=True)  # "Meesho" or "Flipkart"
    name = Column(String(100), nullable=False)
    account_holder = Column(String(150), nullable=True)
    created_at = Column(DateTime, default=datetime.now)

    daily_entries = relationship(
        "DailyEntry",
        back_populates="account",
        cascade="all, delete-orphan",
    )


class DailyEntry(Base):
    __tablename__ = "daily_entries"

    id = Column(Integer, primary_key=True, index=True)
    account_id = Column(Integer, ForeignKey("daily_entry_accounts.id", ondelete="CASCADE"), nullable=False, index=True)
    entry_date = Column(Date, nullable=False, index=True)
    entry_type = Column(String(20), nullable=False)  # "DISPATCH", "RETURN", "PAYMENT"
    balance_category = Column(String(20), nullable=False, default="YOU'LL GET")  # "YOU'LL GET" or "YOU'LL GIVE"
    amount = Column(Float, nullable=False, default=0.0)
    note = Column(Text, nullable=True)
    created_by_user_id = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.now)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)

    account = relationship("DailyEntryAccount", back_populates="daily_entries")
    attachments = relationship(
        "DailyEntryAttachment",
        back_populates="daily_entry",
        cascade="all, delete-orphan",
        order_by="DailyEntryAttachment.id.asc()",
    )


class DailyEntryAttachment(Base):
    __tablename__ = "daily_entry_attachments"

    id = Column(Integer, primary_key=True, index=True)
    daily_entry_id = Column(Integer, ForeignKey("daily_entries.id", ondelete="CASCADE"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    content_type = Column(String(100), nullable=False, default="application/octet-stream")
    file_size = Column(Integer, nullable=False, default=0)
    file_path = Column(String(500), nullable=True)
    file_data = Column(LargeBinary, nullable=True)
    created_at = Column(DateTime, default=datetime.now)

    daily_entry = relationship("DailyEntry", back_populates="attachments")
