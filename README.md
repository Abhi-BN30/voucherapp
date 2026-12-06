# Voucher App

Next.js + Neon PostgreSQL payment voucher management app for personal/project use.

## Phase 1 + 2 additions
- Dashboard analytics with date-range summary, monthly expenditure, payment-mode distribution and expense-type analysis.
- Professional voucher reference display: `PV/YY-YY/0001`.
- Voucher register CSV and Excel-compatible `.xls` export.
- Column sorting, six-field voucher search and date/type/mode filters.
- Payee registry and per-payee payment history.
- Quick Create via **Save & New**; date/type/mode are retained for rapid entry.
- Duplicate-voucher warning with explicit **Save Anyway** option.
- Soft-delete/archive with restore instead of permanent deletion.
- PDF preview and download.

## Database
Run `scripts/phase-1-2.sql` in Neon after the existing schema. It is safe to run with `IF NOT EXISTS` guards.

Run `scripts/voucher-bills.sql` before deploying the bill attachment feature. Bills are stored in Neon and are appended after each voucher in PDF previews and downloads. Each PDF, JPG, JPEG or PNG bill may be up to 10 MiB; the hosting environment must also allow the combined request and generated PDF sizes.

Run `scripts/voucher-audit.sql` after `voucher-bills.sql` and before deploying voucher audit history. History covers changes made through this app after the feature is deployed; earlier edits and direct database changes are not reconstructed.

## Environment
Copy `.env.example` to `.env.local` and set `DATABASE_URL` and `SESSION_SECRET`.

## Run
```bash
npm install
npm run dev
```
