import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { generateVoucherPDF } from "../lib/voucher-pdf";

async function main() {
  // readBills does not query the database, but its module also contains the DB loader.
  process.env.DATABASE_URL ||= "postgresql://test:test@localhost/test";
  const { readBills, MAX_BILL_SIZE } = await import("../lib/voucher-bills");
  const billPdf = await PDFDocument.create();
  billPdf.addPage([200, 300]);
  billPdf.addPage([350, 400]);
  const pdfBytes = await billPdf.save();
  const pngBytes = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aXcAAAAASUVORK5CYII=",
    "base64"
  );

  const form = new FormData();
  form.append("bills", new File([new Uint8Array(pdfBytes)], "bill.pdf", { type: "application/pdf" }));
  form.append("bills", new File([pngBytes], "bill.png", { type: "image/png" }));
  const parsed = JSON.parse(await readBills(form));
  assert.deepEqual(parsed.map((b: { file_name: string }) => b.file_name), ["bill.pdf", "bill.png"]);

  const invalid = new FormData();
  invalid.append("bills", new File(["not a PDF"], "invalid.pdf", { type: "application/pdf" }));
  await assert.rejects(readBills(invalid), /invalid, unsupported or password-protected/);
  const oversized = new FormData();
  oversized.append("bills", new File([new Uint8Array(MAX_BILL_SIZE + 1)], "large.pdf", { type: "application/pdf" }));
  await assert.rejects(readBills(oversized), /10 MB or smaller/);

  const voucher = {
    voucher_id: 1, voucher_date: "2026-01-01", payee: "Test",
    amount: 100, amount_in_words: "One hundred", type_of_payee: "Civil",
    mode_of_payment: "Cash", towards: "Test", bills: [
      { file_data: pdfBytes, mime_type: "application/pdf" },
      { file_data: pngBytes, mime_type: "image/png" },
    ],
  };
  const output = await PDFDocument.load(await generateVoucherPDF([
    voucher,
    { ...voucher, voucher_id: 2, bills: [] },
  ]));
  assert.equal(output.getPageCount(), 5);
  assert.deepEqual(output.getPages().map((page) => page.getSize()), [
    { width: 841.89, height: 595.28 },
    { width: 200, height: 300 },
    { width: 350, height: 400 },
    { width: 595.28, height: 841.89 },
    { width: 841.89, height: 595.28 },
  ]);
  console.log("Bill validation and PDF page ordering passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
