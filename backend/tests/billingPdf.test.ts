import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "../src/generated/prisma/client.js";
import type { InvoiceDocumentContext } from "../src/interfaces/billingDocument.js";
import { createBillingDocumentRepository } from "../src/repositories/billingDocumentRepository.js";
import { printable } from "../src/services/pdfLayout.js";
import {
  describeItem,
  type InvoicePdfData,
  renderInvoicePdf,
  renderPaymentReceiptPdf,
} from "../src/services/pdfRenderers.js";
import { amountInWords } from "../src/utils/money.js";

const dec = (value: string) => ({
  toFixed: (digits = 2) => Number(value).toFixed(digits),
});

const context: InvoiceDocumentContext = {
  ownerName: "Sunita Deshmukh",
  ownerMobile: "9000000002",
  tenantName: "\u0930\u094B\u0939\u0928",
  tenantMobile: "9000000001",
  rooms: [{ number: "204", propertyName: "Shanti Niwas", address: ["Mumbai"] }],
  readings: [],
  payments: [
    {
      paidOn: new Date("2026-12-05"),
      method: "UPI",
      reference: "4335",
      amount: "5000.00",
    },
  ],
};

const invoice: InvoicePdfData = {
  id: "7f3a91c2-0000-4000-8000-000000000001",
  billingYear: 2026,
  billingMonth: 12,
  status: "ISSUED",
  collectionStatus: "PARTIAL",
  isOverdue: false,
  issueDate: new Date("2026-12-01"),
  dueDate: new Date("2026-12-28"),
  totalAmount: "8500.00",
  paidAmount: "5000.00",
  outstandingAmount: "3500.00",
  items: [
    {
      type: "RENT",
      description: "Monthly rent (31/31 days)",
      amount: "8500.00",
      allocatedAmount: "5000.00",
      remainingAmount: "3500.00",
    },
  ],
};

const pageCount = (pdf: Buffer): number =>
  pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g)?.length ?? 0;

describe("amountInWords", () => {
  it.each([
    ["0.00", "Rupees zero only"],
    ["15.00", "Rupees fifteen only"],
    ["9550.50", "Rupees nine thousand five hundred fifty and fifty paise only"],
    ["120000.00", "Rupees one lakh twenty thousand only"],
    [
      "12345678.09",
      "Rupees one crore twenty-three lakh forty-five thousand six hundred seventy-eight and nine paise only",
    ],
  ])("spells %s", (value, words) => {
    expect(amountInWords(value)).toBe(words);
  });
});

describe("describeItem", () => {
  it("turns stored descriptions into plain text", () => {
    expect(
      describeItem({ type: "RENT", description: "Monthly rent (31/31 days)" })
    ).toEqual({ label: "Rent", detail: "Full month, 31 days" });
    expect(
      describeItem({
        type: "RENT",
        description: "Prorated rent (10/31 days @ 8000.00)",
      }).detail
    ).toBe("10 of 31 days, at \u20B98,000.00 a month");
    expect(
      describeItem({ type: "WATER", description: "WATER (FIXED)" }).detail
    ).toBe("Fixed monthly charge");
    expect(
      describeItem({ type: "WATER", description: "WATER (MANUAL)" }).detail
    ).toBe("");
  });

  it("keeps text typed by the owner", () => {
    expect(describeItem({ type: "OTHER", description: "New key" }).label).toBe(
      "New key"
    );
    expect(
      describeItem({ type: "LATE_FEE", description: "5 days late" })
    ).toEqual({ label: "Late fee", detail: "5 days late" });
  });

  it("shows the meter reading and the fixed part of the charge", () => {
    expect(
      describeItem(
        { type: "ELECTRICITY", description: null },
        {
          type: "ELECTRICITY",
          amount: "1050.00",
          previousReading: "1240.000",
          currentReading: "1365.000",
          unitsConsumed: "125.000",
          unitRate: "8.0000",
        }
      ).detail
    ).toBe(
      "Meter 1,240 to 1,365\n125 units at \u20B98.00, plus \u20B950.00 fixed"
    );
  });
});

describe("printable", () => {
  it("drops letters the font cannot draw and falls back when none are left", () => {
    expect(printable("Ramesh \u0915\u0941\u092E\u093E\u0930")).toBe("Ramesh");
    expect(printable("\u0915\u0941\u092E\u093E\u0930", "Tenant")).toBe(
      "Tenant"
    );
  });
});

describe("billing PDFs", () => {
  it("fits a normal invoice on one page and splits a long one", async () => {
    expect(pageCount(await renderInvoicePdf(invoice, context))).toBe(1);
    const long = {
      ...invoice,
      items: Array.from({ length: 60 }, () => invoice.items[0]!),
    };
    expect(pageCount(await renderInvoicePdf(long, context))).toBeGreaterThan(1);
  });

  it.each(["DRAFT", "VOID"] as const)(
    "renders a %s invoice",
    async (status) => {
      const pdf = await renderInvoicePdf(
        { ...invoice, status, items: [] },
        { ...context, rooms: [], payments: [] }
      );
      expect(pageCount(pdf)).toBe(1);
    }
  );

  it("renders a receipt when the invoice lines are missing", async () => {
    const pdf = await renderPaymentReceiptPdf(
      {
        id: invoice.id,
        paidOn: new Date("2026-12-05"),
        method: "CASH",
        status: "REVERSED",
        reference: null,
        reversalReason: "Wrong tenant",
        amount: "500.00",
        allocations: [{ invoiceItemId: "x", amount: "500.00" }],
      },
      { ...context, lines: [] }
    );
    expect(pageCount(pdf)).toBe(1);
  });
});

describe("billing document repository", () => {
  it("lists only this invoice's share of posted payments", async () => {
    const paymentFindMany = vi.fn().mockResolvedValue([
      {
        paidOn: new Date("2026-12-05"),
        method: "UPI",
        reference: null,
        allocations: [{ amount: dec("100.10") }, { amount: dec("200.20") }],
      },
    ]);
    const tenancyFindUnique = vi.fn().mockResolvedValue({
      tenant: {
        loginUser: { name: "Rohan", mobile_no: "1" },
        owner: { name: "Sunita", mobile_no: "2" },
      },
      occupancies: [],
    });
    const repo = createBillingDocumentRepository({
      payment: { findMany: paymentFindMany },
      tenancy: { findUnique: tenancyFindUnique },
      utilityCharge: { findMany: vi.fn().mockResolvedValue([]) },
    } as unknown as PrismaClient);

    const result = await repo.getInvoiceContext({
      id: "inv",
      tenancyId: "ten",
      billingYear: 2026,
      billingMonth: 12,
    });
    expect(result.payments[0]!.amount).toBe("300.30");
    expect(paymentFindMany.mock.calls[0]![0]).toMatchObject({
      where: { tenancyId: "ten", status: "POSTED" },
      select: { allocations: { where: { invoiceItem: { invoiceId: "inv" } } } },
    });
    expect(JSON.stringify(tenancyFindUnique.mock.calls)).not.toMatch(
      /aadhaar/i
    );
  });
});
