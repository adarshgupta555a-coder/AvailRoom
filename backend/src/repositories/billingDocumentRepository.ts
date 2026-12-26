import { notFound } from "../errors/appError.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type {
  BillingParties,
  IBillingDocumentRepository,
} from "../interfaces/billingDocument.js";
import { fromPaise, sumPaise, toPaise } from "../utils/money.js";

const findParties = async (
  prisma: PrismaClient,
  tenancyId: string,
  billingYear: number,
  billingMonth: number
): Promise<BillingParties> => {
  const contact = { select: { name: true, mobile_no: true } } as const;
  const tenancy = await prisma.tenancy.findUnique({
    where: { id: tenancyId },
    select: {
      tenant: { select: { loginUser: contact, owner: contact } },
      occupancies: {
        where: {
          startsOn: { lt: new Date(Date.UTC(billingYear, billingMonth, 1)) },
          OR: [
            { endsOn: null },
            {
              endsOn: {
                gt: new Date(Date.UTC(billingYear, billingMonth - 1, 1)),
              },
            },
          ],
        },
        orderBy: { startsOn: "desc" },
        select: {
          room: {
            select: {
              number: true,
              property: {
                select: {
                  name: true,
                  addressLine1: true,
                  addressLine2: true,
                  city: true,
                  state: true,
                  postalCode: true,
                },
              },
            },
          },
        },
      },
    },
  });
  if (!tenancy) throw notFound("Tenancy not found");

  const { loginUser, owner } = tenancy.tenant;
  return {
    ownerName: owner.name,
    ownerMobile: owner.mobile_no,
    tenantName: loginUser.name,
    tenantMobile: loginUser.mobile_no,
    rooms: tenancy.occupancies.map(({ room: { number, property } }) => ({
      number,
      propertyName: property.name,
      address: [
        [property.addressLine1, property.addressLine2]
          .filter(Boolean)
          .join(", "),
        [property.city, property.state, property.postalCode]
          .filter(Boolean)
          .join(", "),
      ].filter((line): line is string => Boolean(line?.trim())),
    })),
  };
};

/**
 * Reads the names, room, meter readings and payments printed on billing PDFs.
 * Selects only printable columns, so Aadhaar data never reaches a document.
 */
export const createBillingDocumentRepository = (
  prisma: PrismaClient
): IBillingDocumentRepository => ({
  async getInvoiceContext({ id, tenancyId, billingYear, billingMonth }) {
    const [parties, charges, payments] = await Promise.all([
      findParties(prisma, tenancyId, billingYear, billingMonth),
      prisma.utilityCharge.findMany({
        where: { tenancyId, billingYear, billingMonth, billingMode: "METERED" },
        orderBy: { createdAt: "asc" },
        select: {
          utilityType: true,
          amount: true,
          previousReading: true,
          currentReading: true,
          unitsConsumed: true,
          unitRate: true,
        },
      }),
      prisma.payment.findMany({
        where: {
          tenancyId,
          status: "POSTED",
          allocations: { some: { invoiceItem: { invoiceId: id } } },
        },
        orderBy: [{ paidOn: "asc" }, { createdAt: "asc" }],
        select: {
          paidOn: true,
          method: true,
          reference: true,
          // One payment can cover several invoices; print only this one's share.
          allocations: {
            where: { invoiceItem: { invoiceId: id } },
            select: { amount: true },
          },
        },
      }),
    ]);

    return {
      ...parties,
      readings: charges.flatMap((c) =>
        c.unitsConsumed && c.unitRate
          ? [
              {
                type: c.utilityType,
                amount: c.amount.toFixed(2),
                previousReading: c.previousReading?.toFixed(3) ?? null,
                currentReading: c.currentReading?.toFixed(3) ?? null,
                unitsConsumed: c.unitsConsumed.toFixed(3),
                unitRate: c.unitRate.toFixed(4),
              },
            ]
          : []
      ),
      payments: payments.map((p) => ({
        paidOn: p.paidOn,
        method: p.method,
        reference: p.reference,
        amount: fromPaise(
          sumPaise(p.allocations.map((a) => toPaise(a.amount.toFixed(2))))
        ),
      })),
    };
  },

  async getReceiptContext({ tenancyId, paidOn, allocations }) {
    const items = await prisma.invoiceItem.findMany({
      where: {
        id: { in: allocations.map((a) => a.invoiceItemId) },
        invoice: { tenancyId },
      },
      select: {
        id: true,
        type: true,
        description: true,
        invoice: { select: { billingYear: true, billingMonth: true } },
      },
    });
    const lines = items
      .map((item) => ({
        invoiceItemId: item.id,
        type: item.type,
        description: item.description,
        billingYear: item.invoice.billingYear,
        billingMonth: item.invoice.billingMonth,
      }))
      .sort(
        (a, b) =>
          a.billingYear - b.billingYear || a.billingMonth - b.billingMonth
      );

    const latest = lines.at(-1);
    const parties = await findParties(
      prisma,
      tenancyId,
      latest?.billingYear ?? paidOn.getUTCFullYear(),
      latest?.billingMonth ?? paidOn.getUTCMonth() + 1
    );
    return { ...parties, lines };
  },
});
