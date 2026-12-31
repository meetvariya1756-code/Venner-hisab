-- Safe, idempotent migration for Daily Entry feature
-- Does NOT modify, drop, or affect any existing tables or live data.

CREATE TABLE IF NOT EXISTS daily_entry_accounts (
    id SERIAL PRIMARY KEY,
    platform VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    account_holder VARCHAR(150),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_daily_entry_accounts_platform ON daily_entry_accounts (platform);

CREATE TABLE IF NOT EXISTS daily_entries (
    id SERIAL PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES daily_entry_accounts(id) ON DELETE CASCADE,
    entry_date DATE NOT NULL,
    entry_type VARCHAR(20) NOT NULL,
    balance_category VARCHAR(20) NOT NULL DEFAULT 'YOU''LL GET',
    amount DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    note TEXT,
    created_by_user_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_daily_entries_account_id ON daily_entries (account_id);
CREATE INDEX IF NOT EXISTS ix_daily_entries_entry_date ON daily_entries (entry_date);

CREATE TABLE IF NOT EXISTS daily_entry_attachments (
    id SERIAL PRIMARY KEY,
    daily_entry_id INTEGER NOT NULL REFERENCES daily_entries(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL DEFAULT 'application/octet-stream',
    file_size INTEGER NOT NULL DEFAULT 0,
    file_path VARCHAR(500),
    file_data BYTEA,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_daily_entry_attachments_daily_entry_id ON daily_entry_attachments (daily_entry_id);

