import PDFDocument from "pdfkit";
import type {
  InvoiceItemType,
  PaymentMethod,
} from "../generated/prisma/enums.js";
import type {
  BillingParties,
  InvoiceDocumentContext,
  InvoiceMeterReading,
  ReceiptDocumentContext,
} from "../interfaces/billingDocument.js";
import type { InvoiceDetail } from "../interfaces/invoice.js";
import type { PaymentRecord } from "../interfaces/payment.js";
import {
  amountInWords,
  fromPaise,
  multiplyUnitsByRateToPaise,
  toPaise,
} from "../utils/money.js";
import {
  amount,
  buildBillingPdf,
  COLOR,
  doorPlate,
  ensureSpace,
  longDate,
  monthName,
  PAGE,
  paragraph,
  type PdfDoc,
  plainNumber,
  printable,
  rule,
  rupees,
  text,
  TONE,
  type Tone,
  wrap,
} from "./pdfLayout.js";

export type InvoicePdfData = Pick<
  InvoiceDetail,
  | "id"
  | "billingYear"
  | "billingMonth"
  | "status"
  | "collectionStatus"
  | "isOverdue"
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
  "id" | "paidOn" | "method" | "status" | "reference" | "amount"
> & {
  reversalReason?: string | null | undefined;
  allocations: ReadonlyArray<
    Pick<PaymentRecord["allocations"][number], "invoiceItemId" | "amount">
  >;
};

export const fmtDate = (d: Date): string => d.toISOString().slice(0, 10);

/** Plain document used by the deposit statement and financial report. */
export const buildPdfBuffer = (
  render: (doc: PdfDoc) => void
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

const ITEM_LABEL: Record<InvoiceItemType, string> = {
  RENT: "Rent",
  ELECTRICITY: "Electricity",
  WATER: "Water",
  LATE_FEE: "Late fee",
  OTHER: "Other charge",
};

const METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: "Cash",
  UPI: "UPI",
  BANK_TRANSFER: "Bank transfer",
  OTHER: "Other",
};

const shortId = (id: string): string => id.slice(0, 8).toUpperCase();

/**
 * Turns a stored item description, such as "ELECTRICITY (125.000 units @
 * 8.0000)", into a label and a plain sentence. Text typed by the owner is kept.
 */
export const describeItem = (
  item: { type: InvoiceItemType; description: string | null; amount?: string },
  reading?: InvoiceMeterReading
): { label: string; detail: string } => {
  const label = ITEM_LABEL[item.type];
  const raw = printable(item.description ?? "");

  if (reading) {
    const usage = `${plainNumber(reading.unitsConsumed)} units at ${unitPrice(reading.unitRate)}`;
    const meter =
      reading.previousReading !== null && reading.currentReading !== null
        ? `Meter ${plainNumber(reading.previousReading)} to ${plainNumber(reading.currentReading)}\n`
        : "";
    const fixed =
      toPaise(reading.amount) -
      multiplyUnitsByRateToPaise(reading.unitsConsumed, reading.unitRate);
    // Ignore a one-paisa rounding difference.
    const extra = fixed > 1 ? `, plus ${rupees(fromPaise(fixed))} fixed` : "";
    return { label, detail: `${meter}${usage}${extra}` };
  }

  const rent =
    /^(?:Monthly|Prorated) rent \((\d+)\/(\d+) days(?: @ ([\d.]+))?\)$/.exec(
      raw
    );
  if (rent) {
    const [, days, total, monthly] = rent;
    return {
      label,
      detail: monthly
        ? `${days} of ${total} days, at ${rupees(monthly)} a month`
        : `Full month, ${total} days`,
    };
  }
  const metered = /^[A-Z]+ \(([\d.]+) units @ ([\d.]+)\)$/.exec(raw);
  if (metered) {
    return {
      label,
      detail: `${plainNumber(metered[1]!)} units at ${unitPrice(metered[2]!)}`,
    };
  }
  if (/^[A-Z]+ \(FIXED\)$/.test(raw)) {
    return { label, detail: "Fixed monthly charge" };
  }
  if (
    /^[A-Z]+ \(MANUAL\)$/.test(raw) ||
    raw.toLowerCase() === label.toLowerCase()
  ) {
    return { label, detail: "" };
  }
  return item.type === "OTHER" && raw
    ? { label: raw, detail: "" }
    : { label, detail: raw };
};

/** A unit rate can have four decimals, so it cannot go through `rupees`. */
const unitPrice = (rate: string): string => `\u20B9${plainNumber(rate, 2)}`;

/** "Room 204" becomes "204", because the plate already says "Room". */
const roomLabel = (value: string): string => {
  const room = printable(value);
  return room.replace(/^room(?:\s+(?:no\.?\s*)?|\s*[-:#]\s*)/i, "") || room;
};

const drawHeader = (
  doc: PdfDoc,
  parties: BillingParties,
  heading: { title: string; subtitle: string; meta: string[] }
): number => {
  const y = PAGE.top;
  const room = roomLabel(parties.rooms[0]?.number ?? "");
  if (room) doorPlate(doc, room, y);

  text(doc, heading.title, PAGE.left, y + 2, { size: 27, bold: true });
  text(doc, heading.subtitle, PAGE.left, y + 34, { size: 14 });
  heading.meta.forEach((line, i) =>
    text(doc, line, PAGE.left, y + 57 + i * 13, {
      size: 9,
      color: COLOR.muted,
    })
  );
  return y + 104;
};

const drawParties = (
  doc: PdfDoc,
  parties: BillingParties,
  labels: { owner: string; tenant: string },
  y: number
): number => {
  const gap = 20;
  const width = (PAGE.width - gap * 2) / 3;
  const [current] = parties.rooms;
  const rooms = [
    ...new Set(parties.rooms.map((r) => roomLabel(r.number)).filter(Boolean)),
  ];
  const property = current
    ? [
        printable(current.propertyName, "Rented room"),
        ...(rooms.length > 0
          ? [`${rooms.length > 1 ? "Rooms" : "Room"} ${rooms.join(", ")}`]
          : []),
        ...current.address.map((line) => printable(line)).filter(Boolean),
      ]
    : [];
  const columns = [
    {
      label: labels.owner,
      lines: [printable(parties.ownerName, "Owner"), parties.ownerMobile],
    },
    {
      label: labels.tenant,
      lines: [printable(parties.tenantName, "Tenant"), parties.tenantMobile],
    },
    { label: "Property", lines: property },
  ].filter((column) => column.lines.length > 0);

  const bottoms = columns.map(({ label, lines: [name = "", ...rest] }, i) => {
    const x = PAGE.left + i * (width + gap);
    text(doc, label, x, y, { size: 9, color: COLOR.muted });
    let cursor = paragraph(doc, name, x, y + 15, width, {
      size: 11,
      bold: true,
    });
    for (const line of rest) {
      cursor = paragraph(doc, line, x, cursor + 1, width, { size: 9.5 });
    }
    return cursor;
  });
  return Math.max(...bottoms) + 20;
};

/** The answer to "how much, and by when" in one tinted band. */
const drawAmountBand = (
  doc: PdfDoc,
  y: number,
  band: {
    tone: Tone;
    label: string;
    value: string;
    status: string;
    notes: string[];
  }
): number => {
  const noteStyle = { size: 9.5, color: COLOR.ink };
  const notes = band.notes.flatMap((note) => wrap(doc, note, 210, noteStyle));
  const height = Math.max(78, 46 + notes.length * 13.5);
  doc.rect(PAGE.left, y, PAGE.width, height).fill(band.tone.wash);

  text(doc, band.label, PAGE.left + 18, y + 17, { size: 10 });
  text(doc, rupees(band.value), PAGE.left + 18, y + 37, {
    size: 30,
    bold: true,
  });
  const x = PAGE.right - 18;
  text(doc, band.status, x, y + 17, {
    size: 13,
    bold: true,
    color: band.tone.ink,
    align: "right",
  });
  notes.forEach((note, i) =>
    text(doc, note, x, y + 39 + i * 13.5, { ...noteStyle, align: "right" })
  );
  return y + height + 26;
};

interface TableRow {
  label: string;
  detail: string;
  values: string[];
}

const VALUE_WIDTH = 88;

/** Table with one wide text column and right-aligned amounts. */
const drawTable = (
  doc: PdfDoc,
  startY: number,
  columns: { first: string; values: string[] },
  rows: TableRow[]
): number => {
  const textWidth = PAGE.width - columns.values.length * VALUE_WIDTH - 12;
  const edge = (i: number) =>
    PAGE.right - (columns.values.length - 1 - i) * VALUE_WIDTH;
  const header = (y: number): number => {
    const style = { size: 9, color: COLOR.muted };
    text(doc, columns.first, PAGE.left, y, style);
    columns.values.forEach((value, i) =>
      text(doc, value, edge(i), y, { ...style, align: "right" })
    );
    rule(doc, y + 14, { weight: 1, color: COLOR.ink });
    return y + 25;
  };

  let y = header(ensureSpace(doc, startY, 70));
  for (const row of rows) {
    const labelStyle = { size: 10.5, bold: true };
    const detailStyle = { size: 9, color: COLOR.muted };
    const label = wrap(doc, row.label, textWidth, labelStyle);
    const detail = row.detail
      ? wrap(doc, row.detail, textWidth, detailStyle)
      : [];
    const height = label.length * 14.7 + detail.length * 12.6 + 10;

    const next = ensureSpace(doc, y, height);
    if (next !== y) y = header(next);

    row.values.forEach((value, i) =>
      text(doc, value, edge(i), y, { size: 10.5, align: "right" })
    );
    let cursor = paragraph(doc, row.label, PAGE.left, y, textWidth, labelStyle);
    if (row.detail) {
      cursor = paragraph(
        doc,
        row.detail,
        PAGE.left,
        cursor + 1,
        textWidth,
        detailStyle
      );
    }
    rule(doc, cursor + 4);
    y = cursor + 15;
  }
  return y;
};

const drawTotals = (
  doc: PdfDoc,
  startY: number,
  lines: Array<{ label: string; value: string; strong?: boolean }>
): number => {
  let y = ensureSpace(doc, startY + 2, lines.length * 22 + 8);
  for (const { label, value, strong = false } of lines) {
    if (strong && lines.length > 1) {
      rule(doc, y - 4, { from: PAGE.right - 220, weight: 1, color: COLOR.ink });
      y += 7;
    }
    const style = { size: strong ? 13 : 10.5, bold: strong };
    text(doc, label, PAGE.right - 220, y, style);
    text(doc, rupees(value), PAGE.right, y, { ...style, align: "right" });
    y += strong ? 26 : 19;
  }
  return y;
};

const invoiceBand = (
  invoice: InvoicePdfData,
  payments: InvoiceDocumentContext["payments"]
): Parameters<typeof drawAmountBand>[2] => {
  const due = longDate(invoice.dueDate);
  const partPaid = `${rupees(invoice.paidAmount)} of ${rupees(invoice.totalAmount)} received`;

  if (invoice.status === "VOID") {
    return {
      tone: TONE.inactive,
      label: "Invoice total",
      value: invoice.totalAmount,
      status: "Cancelled",
      notes: ["Do not pay this invoice."],
    };
  }
  if (invoice.status === "DRAFT") {
    return {
      tone: TONE.inactive,
      label: "Invoice total",
      value: invoice.totalAmount,
      status: "Draft",
      notes: ["Not issued yet. The amount may change."],
    };
  }
  if (invoice.collectionStatus === "PAID") {
    const last = payments.at(-1);
    return {
      tone: TONE.paid,
      label: "Amount paid",
      value: invoice.paidAmount,
      status: "Paid in full",
      notes: last ? [`Last payment on ${longDate(last.paidOn)}`] : [],
    };
  }
  const partial = invoice.collectionStatus === "PARTIAL";
  const base = {
    label: partial ? "Balance due" : "Amount due",
    value: invoice.outstandingAmount,
  };
  if (invoice.isOverdue) {
    return {
      ...base,
      tone: TONE.late,
      status: "Overdue",
      notes: [`Payment was due on ${due}`, ...(partial ? [partPaid] : [])],
    };
  }
  return partial
    ? {
        ...base,
        tone: TONE.partial,
        status: "Partly paid",
        notes: [`Pay the balance by ${due}`, partPaid],
      }
    : { ...base, tone: TONE.due, status: `Pay by ${due}`, notes: [] };
};

export const renderInvoicePdf = (
  invoice: InvoicePdfData,
  context: InvoiceDocumentContext
): Promise<Buffer> => {
  const month = monthName(invoice.billingYear, invoice.billingMonth);
  const number = `INV-${invoice.billingYear}${String(invoice.billingMonth).padStart(2, "0")}-${shortId(invoice.id)}`;

  return buildBillingPdf(
    `Rent invoice ${month}`,
    `Invoice ${number}. Made with Avail Rent.`,
    (doc) => {
      let y = drawHeader(doc, context, {
        title: "Rent invoice",
        subtitle: month,
        meta: [
          `Invoice number ${number}`,
          `Issued on ${longDate(invoice.issueDate)}`,
        ],
      });
      y = drawParties(doc, context, { owner: "From", tenant: "Billed to" }, y);
      y = drawAmountBand(doc, y, invoiceBand(invoice, context.payments));

      // Paid and balance columns only help once some money has come in.
      const partial = invoice.collectionStatus === "PARTIAL";
      const readings = [...context.readings];
      const rows = invoice.items.map((item) => {
        // An amount the owner edited no longer matches its meter reading.
        const match = readings.findIndex(
          (r) => r.type === item.type && r.amount === item.amount
        );
        const [reading] = match >= 0 ? readings.splice(match, 1) : [];
        return {
          ...describeItem(item, reading),
          values: (partial
            ? [item.amount, item.allocatedAmount, item.remainingAmount]
            : [item.amount]
          ).map(amount),
        };
      });
      y = drawTable(
        doc,
        y,
        {
          first: "Charges",
          values: partial ? ["Amount", "Paid", "Balance"] : ["Amount"],
        },
        rows
      );
      const received = toPaise(invoice.paidAmount) > 0;
      y = drawTotals(doc, y, [
        { label: "Total", value: invoice.totalAmount, strong: !received },
        ...(received
          ? [
              { label: "Paid", value: invoice.paidAmount },
              {
                label: "Balance due",
                value: invoice.outstandingAmount,
                strong: true,
              },
            ]
          : []),
      ]);

      if (context.payments.length > 0) {
        y = drawTable(
          doc,
          y + 16,
          { first: "Payments received", values: ["Amount"] },
          context.payments.map((payment) => {
            const reference = printable(payment.reference ?? "");
            return {
              label: longDate(payment.paidOn),
              detail: `${METHOD_LABEL[payment.method]}${reference ? `, reference ${reference}` : ""}`,
              values: [amount(payment.amount)],
            };
          })
        );
      }

      y = ensureSpace(doc, y + 12, 28);
      paragraph(
        doc,
        `All amounts are in Indian rupees (INR). For any question about this invoice, contact ${printable(context.ownerName, "the owner")} on ${context.ownerMobile}.`,
        PAGE.left,
        y,
        PAGE.width,
        { size: 9, color: COLOR.muted }
      );
    }
  );
};

export const renderPaymentReceiptPdf = (
  payment: PaymentReceiptPdfData,
  context: ReceiptDocumentContext
): Promise<Buffer> => {
  const number = `RCT-${fmtDate(payment.paidOn).replaceAll("-", "")}-${shortId(payment.id)}`;
  const reversed = payment.status === "REVERSED";
  const reference = printable(payment.reference ?? "");
  const reason = printable(payment.reversalReason ?? "");
  const months = [
    ...new Set(
      context.lines.map((l) => monthName(l.billingYear, l.billingMonth))
    ),
  ];

  return buildBillingPdf(
    `Rent receipt ${longDate(payment.paidOn)}`,
    `Receipt ${number}. Made with Avail Rent.`,
    (doc) => {
      let y = drawHeader(doc, context, {
        title: "Payment receipt",
        subtitle:
          months.length === 0
            ? longDate(payment.paidOn)
            : months.length === 1
              ? `For ${months[0]}`
              : `For ${months[0]} to ${months.at(-1)}`,
        meta: [
          `Receipt number ${number}`,
          `Payment date ${longDate(payment.paidOn)}`,
        ],
      });
      y = drawParties(
        doc,
        context,
        { owner: "Received by", tenant: "Received from" },
        y
      );
      y = drawAmountBand(doc, y, {
        tone: reversed ? TONE.late : TONE.paid,
        label: reversed ? "Payment amount" : "Amount received",
        value: payment.amount,
        status: reversed ? "Reversed" : "Payment received",
        notes: reversed
          ? [
              "This receipt is no longer valid.",
              ...(reason ? [`Reason: ${reason}`] : []),
            ]
          : [
              `Payment method: ${METHOD_LABEL[payment.method]}`,
              ...(reference ? [`Reference ${reference}`] : []),
            ],
      });

      text(doc, "Amount in words", PAGE.left, y, {
        size: 9,
        color: COLOR.muted,
      });
      y = paragraph(
        doc,
        amountInWords(payment.amount),
        PAGE.left,
        y + 15,
        PAGE.width,
        { size: 11 }
      );

      const order = new Map(
        context.lines.map((line, i) => [line.invoiceItemId, i])
      );
      const rows = [...payment.allocations]
        .sort(
          (a, b) =>
            (order.get(a.invoiceItemId) ?? order.size) -
            (order.get(b.invoiceItemId) ?? order.size)
        )
        .map((allocation) => {
          const line = context.lines[order.get(allocation.invoiceItemId) ?? -1];
          return {
            label: line ? describeItem(line).label : "Invoice charge",
            detail: line ? monthName(line.billingYear, line.billingMonth) : "",
            values: [amount(allocation.amount)],
          };
        });
      y = drawTable(
        doc,
        y + 18,
        { first: "Payment for", values: ["Amount"] },
        rows
      );
      y = drawTotals(doc, y, [
        { label: "Total", value: payment.amount, strong: true },
      ]);

      if (!reversed) {
        y = ensureSpace(doc, y + 50, 40);
        rule(doc, y, { from: PAGE.right - 190, color: COLOR.muted });
        text(doc, "Owner's signature", PAGE.right - 190, y + 9, {
          size: 9,
          color: COLOR.muted,
        });
      }
    }
  );
};
