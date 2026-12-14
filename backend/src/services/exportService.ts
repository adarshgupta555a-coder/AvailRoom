import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { notFound } from "../errors/appError.js";
import type { IDepositRepository } from "../interfaces/deposit.js";
import type { IExpenseRepository } from "../interfaces/expense.js";
import type { IInvoiceRepository } from "../interfaces/invoice.js";
import type { IPaymentRepository } from "../interfaces/payment.js";
import type {
  FinancialReportQuery,
  IExportService,
  IFinancialReportService,
} from "../interfaces/report.js";
import { getBusinessDateUtc } from "../repositories/quotaHelper.js";
import { parseUtcDate } from "../utils/intervals.js";
import { formatInrAscii } from "../utils/money.js";

export interface ExportServiceDeps {
  invoiceRepo: IInvoiceRepository;
  paymentRepo: IPaymentRepository;
  depositRepo: IDepositRepository;
  expenseRepo: IExpenseRepository;
  reportService: IFinancialReportService;
}

const fmtDate = (d: Date): string => d.toISOString().slice(0, 10);

const buildPdfBuffer = (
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

const writeWorkbookBuffer = async (
  workbook: ExcelJS.Workbook
): Promise<Buffer> => {
  const buf = await workbook.xlsx.writeBuffer();
  return Buffer.from(buf);
};

/**
 * Business service generating owner-scoped PDF documents (`pdfkit`) and Excel spreadsheets (`exceljs`).
 */
export const createExportService = (
  deps: ExportServiceDeps
): IExportService => ({
  async exportInvoicePdf(ownerId: string, invoiceId: string): Promise<Buffer> {
    const invoice = await deps.invoiceRepo.findByIdForOwner(
      invoiceId,
      ownerId,
      getBusinessDateUtc()
    );
    if (!invoice) {
      throw notFound("Invoice not found");
    }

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
  },

  async exportPaymentReceiptPdf(
    ownerId: string,
    paymentId: string
  ): Promise<Buffer> {
    const payment = await deps.paymentRepo.findByIdForOwner(paymentId, ownerId);
    if (!payment) {
      throw notFound("Payment not found");
    }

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
  },

  async exportDepositStatementPdf(
    ownerId: string,
    tenancyId: string
  ): Promise<Buffer> {
    const deposit = await deps.depositRepo.findByTenancyForOwner(
      tenancyId,
      ownerId
    );
    if (!deposit) {
      throw notFound("Security deposit not found");
    }

    return buildPdfBuffer((doc) => {
      doc.fontSize(18).text("AVAIL RENT - SECURITY DEPOSIT STATEMENT");
      doc.moveDown(0.5);
      doc.fontSize(10);
      doc.text(`Deposit ID: ${deposit.id}`);
      doc.text(`Tenancy ID: ${deposit.tenancyId}`);
      doc.text(`Status: ${deposit.status}`);
      doc.moveDown();

      doc.text(`Total Received: ${formatInrAscii(deposit.totalReceived)}`);
      doc.text(`Total Deducted: ${formatInrAscii(deposit.totalDeducted)}`);
      doc.text(`Total Adjusted: ${formatInrAscii(deposit.totalAdjusted)}`);
      doc.text(`Total Refunded: ${formatInrAscii(deposit.totalRefunded)}`);
      doc.text(`Current Held Balance: ${formatInrAscii(deposit.heldBalance)}`);
      doc.moveDown();

      doc.fontSize(12).text("Ledger Transactions", { underline: true });
      doc.moveDown(0.3);
      doc.fontSize(10);
      for (const txn of deposit.transactions) {
        doc.text(
          `${fmtDate(txn.createdAt)} | ${txn.type} | ${formatInrAscii(txn.amount)}${txn.reason ? ` (${txn.reason})` : ""}`
        );
      }

      if (deposit.settlement) {
        doc.moveDown();
        doc.fontSize(12).text("Settlement Snapshot", { underline: true });
        doc.fontSize(10);
        doc.text(`Settled On: ${fmtDate(deposit.settlement.settledOn)}`);
        doc.text(
          `Final Refunded: ${formatInrAscii(deposit.settlement.totalRefunded)}`
        );
        if (deposit.settlement.remarks) {
          doc.text(`Remarks: ${deposit.settlement.remarks}`);
        }
      }
    });
  },

  async exportFinancialReportPdf(
    ownerId: string,
    query: FinancialReportQuery
  ): Promise<Buffer> {
    const report = await deps.reportService.getFinancialReport(ownerId, query);

    return buildPdfBuffer((doc) => {
      doc.fontSize(18).text("AVAIL RENT - FINANCIAL SUMMARY REPORT");
      doc.moveDown(0.5);
      doc.fontSize(10);
      doc.text(`Owner ID: ${report.ownerId}`);
      doc.text(
        `Period: ${fmtDate(report.period.fromDate)} to ${fmtDate(new Date(report.period.toDateExclusive.getTime() - 1))}`
      );
      doc.text(`As of Date: ${fmtDate(report.asOfDate)}`);
      doc.moveDown();

      doc.fontSize(12).text("Operating Revenue (Billed - ISSUED)", {
        underline: true,
      });
      doc.fontSize(10);
      doc.text(`Rent Billed: ${formatInrAscii(report.billedRevenue.rent)}`);
      doc.text(
        `Electricity Billed: ${formatInrAscii(report.billedRevenue.electricity)}`
      );
      doc.text(`Water Billed: ${formatInrAscii(report.billedRevenue.water)}`);
      doc.text(`Other Billed: ${formatInrAscii(report.billedRevenue.other)}`);
      doc.text(
        `Total Billed Revenue: ${formatInrAscii(report.billedRevenue.total)}`
      );
      doc.moveDown();

      doc.fontSize(12).text("Cash Collections (POSTED Payments)", {
        underline: true,
      });
      doc.fontSize(10);
      doc.text(
        `Total Collected: ${formatInrAscii(report.cashCollections.total)}`
      );
      doc.text(
        `Excluded Reversed Payments (${report.cashCollections.reversedPaymentCount}): ${formatInrAscii(report.cashCollections.reversedAmountExcluded)}`
      );
      doc.moveDown();

      doc.fontSize(12).text("Operating Expenses (ACTIVE)", { underline: true });
      doc.fontSize(10);
      doc.text(`Maintenance: ${formatInrAscii(report.expenses.MAINTENANCE)}`);
      doc.text(`Repairs: ${formatInrAscii(report.expenses.REPAIRS)}`);
      doc.text(`Utilities: ${formatInrAscii(report.expenses.UTILITIES)}`);
      doc.text(`Salary: ${formatInrAscii(report.expenses.SALARY)}`);
      doc.text(`Other: ${formatInrAscii(report.expenses.OTHER)}`);
      doc.text(
        `Total Operating Expenses: ${formatInrAscii(report.expenses.total)}`
      );
      doc.moveDown();

      doc.fontSize(12).text("Net Operating Profit & Liabilities", {
        underline: true,
      });
      doc.fontSize(10);
      doc.text(
        `Accrual Net Operating Profit: ${formatInrAscii(report.profitLoss.accrualBasis.netOperatingProfit)}`
      );
      doc.text(
        `Cash Net Operating Profit: ${formatInrAscii(report.profitLoss.cashBasis.netOperatingProfit)}`
      );
      doc.text(
        `Outstanding Receivables: ${formatInrAscii(report.receivables.totalOutstanding)} (Overdue: ${formatInrAscii(report.receivables.overdueReceivables)})`
      );
      doc.text(
        `Security Deposits Held (Liability): ${formatInrAscii(report.securityDepositsLiability.currentHeldBalance)}`
      );
    });
  },

  async exportPaymentsExcel(ownerId, query) {
    const result = await deps.paymentRepo.listByOwner({
      ownerId,
      fromDate: query.fromDate ? parseUtcDate(query.fromDate) : undefined,
      toDate: query.toDate ? parseUtcDate(query.toDate) : undefined,
      skip: 0,
      take: 5000,
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Payments");
    sheet.columns = [
      { header: "Payment ID", key: "id", width: 38 },
      { header: "Tenancy ID", key: "tenancyId", width: 38 },
      { header: "Paid On", key: "paidOn", width: 14 },
      { header: "Method", key: "method", width: 16 },
      { header: "Status", key: "status", width: 12 },
      { header: "Amount (INR)", key: "amount", width: 16 },
      { header: "Reference", key: "reference", width: 22 },
      { header: "Reversal Reason", key: "reversalReason", width: 28 },
    ];

    for (const p of result.items) {
      sheet.addRow({
        id: p.id,
        tenancyId: p.tenancyId,
        paidOn: fmtDate(p.paidOn),
        method: p.method,
        status: p.status,
        amount: Number(p.amount),
        reference: p.reference ?? "",
        reversalReason: p.reversalReason ?? "",
      });
    }

    return writeWorkbookBuffer(workbook);
  },

  async exportExpensesExcel(ownerId, query) {
    const result = await deps.expenseRepo.listByOwner({
      ownerId,
      fromDate: query.fromDate ? parseUtcDate(query.fromDate) : undefined,
      toDate: query.toDate ? parseUtcDate(query.toDate) : undefined,
      skip: 0,
      take: 5000,
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Expenses");
    sheet.columns = [
      { header: "Expense ID", key: "id", width: 38 },
      { header: "Property", key: "propertyName", width: 24 },
      { header: "Category", key: "category", width: 16 },
      { header: "Incurred On", key: "incurredOn", width: 14 },
      { header: "Method", key: "paymentMethod", width: 16 },
      { header: "Status", key: "status", width: 10 },
      { header: "Amount (INR)", key: "amount", width: 16 },
      { header: "Description", key: "description", width: 30 },
    ];

    for (const e of result.items) {
      sheet.addRow({
        id: e.id,
        propertyName: e.propertyName ?? "General",
        category: e.category,
        incurredOn: fmtDate(e.incurredOn),
        paymentMethod: e.paymentMethod,
        status: e.status,
        amount: Number(e.amount),
        description: e.description ?? "",
      });
    }

    return writeWorkbookBuffer(workbook);
  },

  async exportInvoicesExcel(ownerId, query) {
    const result = await deps.invoiceRepo.listByOwner({
      ownerId,
      billingYear: query.billingYear,
      billingMonth: query.billingMonth,
      skip: 0,
      take: 5000,
      asOfDate: getBusinessDateUtc(),
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Invoices");
    sheet.columns = [
      { header: "Invoice ID", key: "id", width: 38 },
      { header: "Tenancy ID", key: "tenancyId", width: 38 },
      { header: "Period", key: "period", width: 12 },
      { header: "Issue Date", key: "issueDate", width: 14 },
      { header: "Due Date", key: "dueDate", width: 14 },
      { header: "Status", key: "status", width: 12 },
      { header: "Collection", key: "collectionStatus", width: 12 },
      { header: "Total (INR)", key: "totalAmount", width: 16 },
      { header: "Paid (INR)", key: "paidAmount", width: 16 },
      { header: "Outstanding (INR)", key: "outstandingAmount", width: 18 },
    ];

    for (const inv of result.items) {
      sheet.addRow({
        id: inv.id,
        tenancyId: inv.tenancyId,
        period: `${inv.billingYear}-${String(inv.billingMonth).padStart(2, "0")}`,
        issueDate: fmtDate(inv.issueDate),
        dueDate: fmtDate(inv.dueDate),
        status: inv.status,
        collectionStatus: inv.collectionStatus,
        totalAmount: Number(inv.totalAmount),
        paidAmount: Number(inv.paidAmount),
        outstandingAmount: Number(inv.outstandingAmount),
      });
    }

    return writeWorkbookBuffer(workbook);
  },

  async exportDuesExcel(ownerId, query) {
    const dues = await deps.reportService.getDuesReport(ownerId, query);

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Receivable Dues");
    sheet.columns = [
      { header: "Invoice ID", key: "invoiceId", width: 38 },
      { header: "Tenant", key: "tenantName", width: 24 },
      { header: "Property", key: "propertyName", width: 24 },
      { header: "Room", key: "roomNumber", width: 10 },
      { header: "Period", key: "period", width: 12 },
      { header: "Due Date", key: "dueDate", width: 14 },
      { header: "Overdue", key: "isOverdue", width: 10 },
      { header: "Total (INR)", key: "totalAmount", width: 16 },
      { header: "Paid (INR)", key: "paidAmount", width: 16 },
      { header: "Outstanding (INR)", key: "outstandingAmount", width: 18 },
    ];

    for (const row of dues.items) {
      sheet.addRow({
        invoiceId: row.invoiceId,
        tenantName: row.tenantName,
        propertyName: row.propertyName ?? "",
        roomNumber: row.roomNumber ?? "",
        period: `${row.billingYear}-${String(row.billingMonth).padStart(2, "0")}`,
        dueDate: fmtDate(row.dueDate),
        isOverdue: row.isOverdue ? "YES" : "NO",
        totalAmount: Number(row.totalAmount),
        paidAmount: Number(row.paidAmount),
        outstandingAmount: Number(row.outstandingAmount),
      });
    }

    return writeWorkbookBuffer(workbook);
  },

  async exportFinancialReportExcel(ownerId, query) {
    const report = await deps.reportService.getFinancialReport(ownerId, query);

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Financial Summary");
    sheet.columns = [
      { header: "Section", key: "section", width: 28 },
      { header: "Metric", key: "metric", width: 34 },
      { header: "Amount (INR)", key: "amount", width: 18 },
    ];

    const rows = [
      ["Billed Revenue", "Rent Billed", Number(report.billedRevenue.rent)],
      [
        "Billed Revenue",
        "Electricity Billed",
        Number(report.billedRevenue.electricity),
      ],
      ["Billed Revenue", "Water Billed", Number(report.billedRevenue.water)],
      ["Billed Revenue", "Other Billed", Number(report.billedRevenue.other)],
      ["Billed Revenue", "Total Billed", Number(report.billedRevenue.total)],
      [
        "Cash Collections",
        "Total Collected",
        Number(report.cashCollections.total),
      ],
      [
        "Cash Collections",
        "Reversed Payments Excluded",
        Number(report.cashCollections.reversedAmountExcluded),
      ],
      [
        "Operating Expenses",
        "Maintenance",
        Number(report.expenses.MAINTENANCE),
      ],
      ["Operating Expenses", "Repairs", Number(report.expenses.REPAIRS)],
      ["Operating Expenses", "Utilities", Number(report.expenses.UTILITIES)],
      ["Operating Expenses", "Salary", Number(report.expenses.SALARY)],
      ["Operating Expenses", "Other", Number(report.expenses.OTHER)],
      ["Operating Expenses", "Total Expenses", Number(report.expenses.total)],
      [
        "Profit & Loss",
        "Accrual Net Operating Profit",
        Number(report.profitLoss.accrualBasis.netOperatingProfit),
      ],
      [
        "Profit & Loss",
        "Cash Net Operating Profit",
        Number(report.profitLoss.cashBasis.netOperatingProfit),
      ],
      [
        "Receivables",
        "Total Outstanding",
        Number(report.receivables.totalOutstanding),
      ],
      [
        "Receivables",
        "Overdue Receivables",
        Number(report.receivables.overdueReceivables),
      ],
      [
        "Deposit Liabilities",
        "Current Security Deposits Held",
        Number(report.securityDepositsLiability.currentHeldBalance),
      ],
    ];

    for (const [section, metric, amount] of rows) {
      sheet.addRow({ section, metric, amount });
    }

    return writeWorkbookBuffer(workbook);
  },
});
