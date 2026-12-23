import PDFDocument from "pdfkit";
import type { InvoiceDetail } from "../interfaces/invoice.js";
import type { PaymentRecord } from "../interfaces/payment.js";
import { formatInrAscii } from "../utils/money.js";

export type InvoicePdfData = Pick<
  InvoiceDetail,
  | "id"
  | "tenancyId"
  | "billingYear"
  | "billingMonth"
  | "status"
  | "collectionStatus"
  | "issueDate"
  | "dueDate"
  | "totalAmount"
  | "paidAmount"
  | "outstandingAmount"
> & {
  items: ReadonlyArray<
    Pick<
      InvoiceDetail["items"][number],
      "type" | "description" | "amount" | "allocatedAmount" | "remainingAmount"
    >
  >;
};

export type PaymentReceiptPdfData = Pick<
  PaymentRecord,
  "id" | "tenancyId" | "paidOn" | "method" | "status" | "reference" | "amount"
> & {
  reversalReason?: string | null | undefined;
  allocations: ReadonlyArray<
    Pick<
      PaymentRecord["allocations"][number],
      "invoiceId" | "invoiceItemId" | "amount"
    >
  >;
};

export const fmtDate = (d: Date): string => d.toISOString().slice(0, 10);

export const buildPdfBuffer = (
  render: (doc: InstanceType<typeof PDFDocument>) => void
): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    render(doc);
    doc.end();
  });

export const renderInvoicePdf = (invoice: InvoicePdfData): Promise<Buffer> => {
  return buildPdfBuffer((doc) => {
    doc.fontSize(18).text("AVAIL RENT - TAX / RENT INVOICE");
    doc.moveDown(0.5);
    doc.fontSize(10);
    doc.text(`Invoice ID: ${invoice.id}`);
    doc.text(`Tenancy ID: ${invoice.tenancyId}`);
    doc.text(
      `Billing Period: ${invoice.billingYear}-${String(invoice.billingMonth).padStart(2, "0")}`
    );
    doc.text(`Status: ${invoice.status} (${invoice.collectionStatus})`);
    doc.text(`Issue Date: ${fmtDate(invoice.issueDate)}`);
    doc.text(`Due Date: ${fmtDate(invoice.dueDate)}`);
    doc.moveDown();

    doc.fontSize(12).text("Line Items", { underline: true });
    doc.moveDown(0.3);
    doc.fontSize(10);
    for (const item of invoice.items) {
      doc.text(
        `${item.type}${item.description ? ` - ${item.description}` : ""}: Amount ${formatInrAscii(item.amount)} | Paid ${formatInrAscii(item.allocatedAmount)} | Due ${formatInrAscii(item.remainingAmount)}`
      );
    }

    doc.moveDown();
    doc.fontSize(11);
    doc.text(`Total Amount: ${formatInrAscii(invoice.totalAmount)}`);
    doc.text(`Paid Amount: ${formatInrAscii(invoice.paidAmount)}`);
    doc.text(`Outstanding Due: ${formatInrAscii(invoice.outstandingAmount)}`);
  });
};

export const renderPaymentReceiptPdf = (
  payment: PaymentReceiptPdfData
): Promise<Buffer> => {
  return buildPdfBuffer((doc) => {
    doc.fontSize(18).text("AVAIL RENT - PAYMENT RECEIPT");
    doc.moveDown(0.5);
    doc.fontSize(10);
    doc.text(`Receipt / Payment ID: ${payment.id}`);
    doc.text(`Tenancy ID: ${payment.tenancyId}`);
    doc.text(`Payment Date: ${fmtDate(payment.paidOn)}`);
    doc.text(`Method: ${payment.method}`);
    doc.text(`Status: ${payment.status}`);
    if (payment.reference) doc.text(`Reference: ${payment.reference}`);
    if (payment.reversalReason) {
      doc.text(`Reversal Reason: ${payment.reversalReason}`);
    }
    doc.moveDown();

    doc.fontSize(12).text("Allocations", { underline: true });
    doc.moveDown(0.3);
    doc.fontSize(10);
    for (const alloc of payment.allocations) {
      doc.text(
        `Invoice ${alloc.invoiceId} | Item ${alloc.invoiceItemId}: ${formatInrAscii(alloc.amount)}`
      );
    }

    doc.moveDown();
    doc.fontSize(12).text(`Total Payment: ${formatInrAscii(payment.amount)}`);
  });
};
