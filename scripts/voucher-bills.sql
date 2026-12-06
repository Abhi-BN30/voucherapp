-- Run in Neon before deploying the bill attachment changes.
CREATE TABLE IF NOT EXISTS voucher_bills (
  bill_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  voucher_id BIGINT NOT NULL REFERENCES vouchers(voucher_id),
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_voucher_bills_voucher_id
  ON voucher_bills (voucher_id, bill_id);
