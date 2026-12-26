import type {
  InvoiceItemType,
  PaymentMethod,
} from "../generated/prisma/enums.js";

export interface BillingRoom {
  number: string;
  propertyName: string;
  /** Printable address lines, blanks already removed. */
  address: string[];
}

/** Who issued the document, who it is for, and which room it covers. */
export interface BillingParties {
  ownerName: string;
  ownerMobile: string;
  tenantName: string;
  tenantMobile: string;
  /** Rooms occupied in the billing month, latest first. */
  rooms: BillingRoom[];
}

export interface InvoiceMeterReading {
  type: InvoiceItemType;
  amount: string;
  previousReading: string | null;
  currentReading: string | null;
  unitsConsumed: string;
  unitRate: string;
}

export interface InvoiceDocumentContext extends BillingParties {
  readings: InvoiceMeterReading[];
  /** Posted payments applied to this invoice, oldest first. */
  payments: Array<{
    paidOn: Date;
    method: PaymentMethod;
    reference: string | null;
    amount: string;
  }>;
}

export interface ReceiptDocumentContext extends BillingParties {
  lines: Array<{
    invoiceItemId: string;
    billingYear: number;
    billingMonth: number;
    type: InvoiceItemType;
    description: string | null;
  }>;
}

/**
 * Extra details printed on invoices and receipts. Callers must first confirm
 * that the user may see the invoice or payment.
 */
export interface IBillingDocumentRepository {
  getInvoiceContext(invoice: {
    id: string;
    tenancyId: string;
    billingYear: number;
    billingMonth: number;
  }): Promise<InvoiceDocumentContext>;
  getReceiptContext(payment: {
    tenancyId: string;
    paidOn: Date;
    allocations: ReadonlyArray<{ invoiceItemId: string }>;
  }): Promise<ReceiptDocumentContext>;
}
