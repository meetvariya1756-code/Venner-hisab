from typing import Optional, List, Dict, Any
from pydantic import BaseModel
from datetime import datetime, date

# Platform Schemas
class PlatformCreate(BaseModel):
    name: str
    code: Optional[str] = None
    description: Optional[str] = None

class PlatformOut(BaseModel):
    id: int
    name: str
    code: Optional[str] = None
    description: Optional[str] = None
    account_count: int = 0
    created_at: datetime

    class Config:
        from_attributes = True

# Bank Account Schemas
class AccountCreate(BaseModel):
    platform_id: int
    name: str  # Store Name / Account Name e.g., "DAPPERDOM", "VIMS"
    account_holder: Optional[str] = None  # e.g., "Prajapati Kiritbhai"
    bank_name: str
    account_number: str
    account_type: str = "Savings"
    opening_balance: float = 0.0
    currency: str = "INR"
    access_code: Optional[str] = None
    phone_number: Optional[str] = None
    pdf_password: Optional[str] = None  # PDF password hint for mobile

class AccountOut(BaseModel):
    id: int
    platform_id: Optional[int] = None
    platform_name: Optional[str] = None
    name: str
    account_holder: Optional[str] = None
    bank_name: str
    account_number: str
    masked_account_number: Optional[str] = None
    account_type: str
    opening_balance: float
    currency: str
    access_code: Optional[str] = None
    phone_number: Optional[str] = None
    pdf_password: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

# Mobile Account Info (for personalized mobile portal)
class AccountInfoOut(BaseModel):
    account_id: int
    store_name: str
    account_holder: Optional[str] = None
    bank_name: str
    masked_account_number: str
    account_type: str
    platform_name: str
    phone_number: Optional[str] = None
    pdf_password: Optional[str] = None  # Pre-fill hint
    access_code: str

# Mobile App & Sync Schemas
class MobileAuthRequest(BaseModel):
    store_name: str
    account_holder: Optional[str] = None
    access_code: Optional[str] = None

class MobileAccountOption(BaseModel):
    id: int
    name: str
    account_holder: Optional[str] = None
    bank_name: str
    platform_name: str
    account_number: str
    masked_account_number: str
    pdf_password: Optional[str] = None

class MobileAuthOut(BaseModel):
    store_id: int
    store_name: str
    account_holder: Optional[str] = None
    bank_name: str
    account_number: str
    masked_account_number: str
    account_type: str
    opening_balance: float
    currency: str
    platform_name: str
    phone_number: Optional[str] = None
    pdf_password: Optional[str] = None
    all_accounts: Optional[List[MobileAccountOption]] = None


class AccountChecklistOut(BaseModel):
    account_id: int
    store_name: str
    account_holder: Optional[str] = None
    bank_name: str
    platform_name: str
    access_code: Optional[str] = None
    phone_number: Optional[str] = None
    status: str  # "RECEIVED" or "PENDING"
    uploaded_via_mobile: bool = False
    uploaded_at: Optional[datetime] = None
    statement_id: Optional[int] = None
    filename: Optional[str] = None
    total_in: float = 0.0
    total_out: float = 0.0
    transaction_count: int = 0
    in_count: int = 0   # Number of credit/IN entries
    out_count: int = 0  # Number of debit/OUT entries


# Category Schemas
class CategoryCreate(BaseModel):
    name: str
    type: str  # INCOME or EXPENSE
    parent_id: Optional[int] = None
    color: Optional[str] = "#6366f1"

class CategoryOut(BaseModel):
    id: int
    name: str
    type: str
    parent_id: Optional[int] = None
    is_system: bool
    color: str

    class Config:
        from_attributes = True

# Party Schemas
class PartyCreate(BaseModel):
    name: str
    category_id: Optional[int] = None
    aliases: Optional[str] = None

class PartyOut(BaseModel):
    id: int
    name: str
    category_id: Optional[int] = None
    category_name: Optional[str] = None
    aliases: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class PartyMergeRequest(BaseModel):
    primary_party_id: int
    secondary_party_ids: List[int]


# Categorization Rule Schemas
class RuleCreate(BaseModel):
    name: str
    pattern: str
    match_type: str = "CONTAINS"  # CONTAINS, EXACT, REGEX, STARTS_WITH
    field: str = "narration"
    party_id: Optional[int] = None
    category_id: Optional[int] = None
    priority: int = 10
    is_active: bool = True

class RuleOut(BaseModel):
    id: int
    name: str
    pattern: str
    match_type: str
    field: str
    party_id: Optional[int] = None
    category_id: Optional[int] = None
    priority: int
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

# Transaction Schemas
class TransactionOut(BaseModel):
    id: int
    statement_id: int
    account_id: int
    date: str
    narration: str
    ref_no: Optional[str] = None
    debit: float
    credit: float
    balance: float
    page_number: int
    party_id: Optional[int] = None
    category_id: Optional[int] = None
    is_categorized: bool
    review_status: str
    party_name: Optional[str] = None
    category_name: Optional[str] = None

    class Config:
        from_attributes = True

class TransactionUpdate(BaseModel):
    party_id: Optional[int] = None
    category_id: Optional[int] = None
    review_status: Optional[str] = None
    create_rule: bool = False
    pattern: Optional[str] = None
    rule_name: Optional[str] = None


# SellEase Integration Schemas (Strictly Required Fields)
class SellEaseProductItem(BaseModel):
    product_name: str  # Configured product name in SellEase (REQUIRED)
    quantity: float    # Total pieces sold (REQUIRED)
    price: float       # Product price configured in SellEase (REQUIRED)
    total: float       # Line total amount: quantity * price (REQUIRED)
    sku: Optional[str] = None
    hsn_code: Optional[str] = None

class SellEasePushRequest(BaseModel):
    account: str                        # Customer / Account name e.g., "MANYA EMPIRE" (REQUIRED)
    date: str                           # Sale Date e.g., "2026-08-26" or "26-8-2026" (REQUIRED)
    products: List[SellEaseProductItem] # List of items sold (REQUIRED, non-empty)
    grand_total: float                  # Grand total amount of all items (REQUIRED)
    entry_type: str = "GAVE"            # "GAVE" (You Gave ₹ / Dispatched) or "GOT"
    notes: Optional[str] = None
    auto_create_account: bool = True
    order_id: Optional[str] = None
    label_batch_id: Optional[str] = None

class SellEaseBatchPushRequest(BaseModel):
    entries: List[SellEasePushRequest]


# ── Daily Entry Schemas (Independent of Transaction Matching) ─
class DailyEntryAttachmentOut(BaseModel):
    id: int
    daily_entry_id: int
    filename: str
    content_type: str
    file_size: int
    file_url: str
    created_at: datetime

    class Config:
        from_attributes = True


class DailyEntryCreate(BaseModel):
    account_id: int
    entry_date: date
    entry_type: str  # "DISPATCH", "RETURN", "PAYMENT"
    balance_category: Optional[str] = None  # "YOU'LL GET" or "YOU'LL GIVE"
    amount: float
    note: Optional[str] = None


class DailyEntryUpdate(BaseModel):
    entry_type: Optional[str] = None
    balance_category: Optional[str] = None
    amount: Optional[float] = None
    note: Optional[str] = None
    entry_date: Optional[date] = None


class DailyEntryOut(BaseModel):
    id: int
    account_id: int
    account_name: Optional[str] = None
    account_holder: Optional[str] = None
    entry_date: date
    entry_type: str
    balance_category: str
    amount: float
    note: Optional[str] = None
    created_by_user_id: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    attachments: List[DailyEntryAttachmentOut] = []

    class Config:
        from_attributes = True


class DailyEntryAccountCreate(BaseModel):
    platform: str  # "Meesho" or "Flipkart"
    name: str
    account_holder: Optional[str] = None


class DailyEntryAccountSummaryOut(BaseModel):
    id: int
    name: str
    account_holder: Optional[str] = None
    platform: str
    total_you_will_get: float = 0.0
    total_you_will_give: float = 0.0
    net_balance: float = 0.0
    status: str = "YOU'LL GET"
    entries_count: int = 0
    date_entries_count: int = 0
    dispatch_total: float = 0.0
    return_total: float = 0.0
    payment_total: float = 0.0


class DailyEntrySummaryResponse(BaseModel):
    total_you_will_get: float = 0.0
    total_you_will_give: float = 0.0
    accounts_count: int = 0
    entries_count: int = 0


