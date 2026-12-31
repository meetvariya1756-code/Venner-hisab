import sqlite3
import os

for path in [
    "/var/www/vhosts/vennerwp.com/venner-hisab.vennerwp.com/accounting.db",
    "/var/www/vhosts/vennerwp.com/venner-hisab.vennerwp.com/backend/accounting.db"
]:
    print("=== Checking:", path, "===")
    if not os.path.exists(path):
        print("Does not exist!")
        continue
    conn = sqlite3.connect(path)
    cur = conn.cursor()
    cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
    tables = cur.fetchall()
    print("Tables:", [t[0] for t in tables])
    for table_name in ["bank_accounts", "statements", "transactions", "users", "platforms", "khatabook_entries"]:
        try:
            cur.execute(f"SELECT count(*) FROM {table_name}")
            cnt = cur.fetchone()[0]
            print(f"  {table_name}: {cnt} rows")
            if cnt > 0 and table_name in ["bank_accounts", "users"]:
                cur.execute(f"SELECT * FROM {table_name} LIMIT 3")
                print(f"    sample: {cur.fetchall()}")
        except Exception as e:
            print(f"  {table_name}: error {e}")
    conn.close()

