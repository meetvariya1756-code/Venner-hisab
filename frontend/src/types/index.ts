export interface Platform {
  id: number;
  name: string;
  code?: string;
  description?: string;
  account_count: number;
  created_at: string;
}

export interface BankAccount {
  id: number;
  platform_id?: number | null;
  platform_name?: string | null;
  name: string; // Store Name e.g., DAPPERDOM, VIMS
  account_holder?: string | null; // e.g., Prajapati Kiritbhai
  bank_name: string;
  account_number: string;
  masked_account_number: string;
  account_type: string;
  opening_balance: number;
  currency: string;
  access_code?: string | null;
  phone_number?: string | null;
  pdf_password?: string | null;
  credit_limit?: number;
  due_date?: string | null;
  upi_id?: string | null;
  created_at: string;
}

export interface StatementRecord {
  id: number;
  account_id: number;
  filename: string;
  year_month: string;
  start_date?: string | null;
  end_date?: string | null;
  opening_balance: number;
  closing_balance: number;
  total_credits: number;
  total_debits: number;
  transaction_count: number;
  status: string;
  uploaded_via_mobile: boolean;
  uploader_name?: string | null;
  uploaded_at?: string | null;
  has_file: boolean;
}

export interface AccountChecklist {
  account_id: number;
  store_name: string;
  account_holder?: string | null;
  bank_name: string;
  platform_name: string;
  access_code?: string | null;
  phone_number?: string | null;
  status: 'RECEIVED' | 'PENDING';
  uploaded_via_mobile: boolean;
  uploaded_at?: string | null;
  statement_id?: number | null;
  filename?: string | null;
  total_in: number;
  total_out: number;
  transaction_count: number;
}

export interface Category {
  id: number;
  name: string;
  type: 'INCOME' | 'EXPENSE';
  parent_id?: number | null;
  is_system: boolean;
  color: string;
}

export interface Party {
  id: number;
  name: string;
  category_id?: number | null;
  aliases: string;
  created_at: string;
}

export interface CategorizationRule {
  id: number;
  name: string;
  pattern: string;
  match_type: string;
  field: string;
  party_id?: number | null;
  category_id?: number | null;
  priority: number;
  is_active: boolean;
  created_at: string;
}

export interface Transaction {
  id: number;
  statement_id: number;
  account_id: number;
  date: string;
  narration: string;
  ref_no?: string | null;
  debit: number;
  credit: number;
  balance: number;
  page_number: number;
  party_id?: number | null;
  category_id?: number | null;
  is_categorized: boolean;
  review_status: string;
  party_name?: string | null;
  category_name?: string | null;
}

export interface StatementSummary {
  account_id: number;
  account_name: string;
  account_holder?: string;
  bank_name: string;
  account_number: string;
  platform_name: string;
  year_month: string;
  total_transactions: number;
  total_in: number;
  total_out: number;
  net: number;
  opening_balance: number;
  closing_balance: number;
  in_entries_count: number;
  out_entries_count: number;
  in_entries: {
    id: number;
    date: string;
    narration: string;
    ref_no?: string;
    amount: number;
    balance: number;
    category: string;
    party?: string;
    page_number: number;
  }[];
  out_entries: {
    id: number;
    date: string;
    narration: string;
    ref_no?: string;
    amount: number;
    balance: number;
    category: string;
    party?: string;
    page_number: number;
  }[];
}

export interface ParsePreviewResult {
  filename: string;
  file_hash: string;
  is_duplicate: boolean;
  duplicate_message: string;
  account_id: number;
  months_info?: {
    year_month: string;
    start_date: string;
    end_date: string;
    transaction_count: number;
    total_credits: number;
    total_debits: number;
    status: 'new' | 'already_uploaded';
    existing_filename?: string | null;
  }[];
  new_months?: string[];
  skipped_months?: string[];
  parsing_result: {
    bank_name: string;
    opening_balance: number;
    closing_balance: number;
    start_date: string;
    end_date: string;
    year_month: string;
    total_credits: number;
    total_debits: number;
    transactions: {
      date: string;
      narration: string;
      ref_no?: string;
      debit: number;
      credit: number;
      balance: number;
      page_number: number;
    }[];
    raw_rows: string[][];
  };
}

export interface DashboardSummary {
  total_income: number;
  total_expense: number;
  net_result: number;
  accounts_count: number;
  platforms_count: number;
  statements_count: number;
  uncategorized_count: number;
  monthly_trend: {
    month: string;
    income: number;
    expense: number;
    net: number;
  }[];
}

export interface PlatformBreakdown {
  platforms: {
    platform_id: number;
    platform_name: string;
    account_count: number;
    total_in: number;
    total_out: number;
    net: number;
  }[];
}

export interface PartyExpense {
  party_name: string;
  total_expense: number;
  tx_count: number;
}

export type UserRole = 'owner' | 'manager';

export interface User {
  id: number;
  username: string;
  role: UserRole;
  full_name?: string;
}

export interface KhatabookSummary {
  total_give: number;
  total_get: number;
  accounts_count: number;
  aging?: {
    days_0_30: number;
    days_31_60: number;
    days_60_plus: number;
    overdue_count: number;
  };
}

export interface KhatabookAccount {
  id: number;
  name: string;
  account_holder?: string;
  bank_name: string;
  account_number: string;
  phone_number?: string | null;
  credit_limit?: number;
  due_date?: string | null;
  upi_id?: string | null;
  is_overdue?: boolean;
  days_overdue?: number;
  credit_used_percent?: number;
  aging_bucket?: '0-30 days' | '31-60 days' | '60+ days';
  total_in: number;
  total_out: number;
  net_balance: number;
  abs_net: number;
  status: "YOU'LL GET" | "YOU'LL GIVE";
  transaction_count: number;
  last_activity_date: string;
  first_activity_date: string;
  created_at: string;
}

export interface KhatabookEntry {
  id: number;
  account_id: number;
  entry_type: 'GAVE' | 'GOT';
  amount: number;
  description: string;
  entry_date: string;
  formatted_date_time?: string;
  running_balance: number;
  you_gave: number; // Debit
  you_got: number;  // Credit
  bill_image_url?: string | null;
}

export interface AccountAnalytics {
  id: number;
  name: string;
  account_holder: string;
  bank_name: string;
  platform_name: string;
  total_credit: number;
  total_debit: number;
  net: number;
  transaction_count: number;
}

export interface OwnerDashboard {
  overview: {
    total_credit: number;
    total_debit: number;
    net_balance: number;
    accounts_count: number;
    statements_count: number;
    transactions_count: number;
  };
  account_summary: AccountAnalytics[];
  monthly_trend: {
    month: string;
    credit: number;
    debit: number;
    net: number;
  }[];
  yearly_summary: {
    year: string;
    credit: number;
    debit: number;
    net: number;
    tx_count: number;
  }[];
  top_credit_accounts: AccountAnalytics[];
  top_debit_accounts: AccountAnalytics[];
}

export interface AiQuickAction {
  label: string;
  action: string;
  accountId?: number;
  accountName?: string;
  upiId?: string;
}

export interface AiClarificationOption {
  id: number;
  name: string;
  holder?: string;
}

export interface AiChatResponse {
  reply: string;
  intent: string;
  language: 'english' | 'gujarati' | 'gujlish' | 'hinglish';
  matched_account?: {
    id: number;
    name: string;
    account_holder: string;
    bank_name: string;
    account_number: string;
    phone_number?: string;
    upi_id?: string;
    credit_limit?: number;
    due_date?: string | null;
    financials: {
      total_gave: number;
      total_got: number;
      net_balance: number;
      status: 'YOU_WILL_GET' | 'YOU_WILL_GIVE' | 'SETTLED';
      entries_count: number;
      recent_entries: {
        id: number;
        type: 'GAVE' | 'GOT';
        amount: number;
        description: string;
        date: string;
      }[];
    };
  } | null;
  clarification_options: AiClarificationOption[];
  quick_actions: AiQuickAction[];
}

// ── Daily Entry Types (Independent of Matching) ─────────────
export type DailyEntryType = 'DISPATCH' | 'RETURN' | 'PAYMENT' | 'UPAD';
export type DailyBalanceCategory = "YOU'LL GET" | "YOU'LL GIVE";

export interface DailyEntryAttachment {
  id: number;
  daily_entry_id: number;
  filename: string;
  content_type: string;
  file_size: number;
  file_url: string;
  created_at: string;
}

export interface DailyEntry {
  id: number;
  account_id: number;
  account_name?: string | null;
  account_holder?: string | null;
  entry_date: string;
  entry_type: DailyEntryType;
  balance_category: DailyBalanceCategory;
  amount: number;
  note?: string | null;
  created_by_user_id?: number | null;
  created_at: string;
  updated_at?: string | null;
  attachments: DailyEntryAttachment[];
}

export interface DailyEntryAccountSummary {
  id: number;
  name: string;
  account_holder?: string | null;
  platform: string;
  total_you_will_get: number;
  total_you_will_give: number;
  net_balance: number;
  status: DailyBalanceCategory;
  entries_count: number;
  date_entries_count: number;
  dispatch_total: number;
  return_total: number;
  payment_total: number;
}

export interface DailyEntrySummary {
  total_you_will_get: number;
  total_you_will_give: number;
  accounts_count: number;
  entries_count: number;
}

