-- Run after voucher-bills.sql and before deploying the audit feature.
CREATE TABLE IF NOT EXISTS voucher_audit (
  audit_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  voucher_id BIGINT NOT NULL REFERENCES vouchers(voucher_id),
  actor_id BIGINT NOT NULL REFERENCES users(user_id),
  action TEXT NOT NULL CHECK (action IN ('created', 'updated', 'archived', 'restored')),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  before_data JSONB,
  after_data JSONB,
  details JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_voucher_audit_voucher
  ON voucher_audit (voucher_id, occurred_at DESC, audit_id DESC);
