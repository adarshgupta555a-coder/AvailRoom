import { badRequest, conflict, notFound } from "../errors/appError.js";
import type {
  DepositStatus,
  DepositTransactionType,
  PrismaClient,
} from "../generated/prisma/client.js";
import type {
  DepositSettlementRecord,
  DepositTransactionRecord,
  IDepositRepository,
  RecordDepositTransactionInput,
  SecurityDepositDetail,
} from "../interfaces/deposit.js";
import { fromPaise, toPaise } from "../utils/money.js";
import { runOwnerSerializedTransaction } from "./quotaHelper.js";

interface DepositRowWithDetails {
  id: string;
  tenancyId: string;
  status: DepositStatus;
  createdAt: Date;
  updatedAt: Date;
  transactions: Array<{
    id: string;
    depositId: string;
    type: DepositTransactionType;
    amount: { toFixed(d?: number): string };
    reason: string | null;
    createdAt: Date;
  }>;
  settlement: {
    id: string;
    depositId: string;
    settledOn: Date;
    totalReceived: { toFixed(d?: number): string };
    totalDeducted: { toFixed(d?: number): string };
    totalAdjusted: { toFixed(d?: number): string };
    totalRefunded: { toFixed(d?: number): string };
    remarks: string | null;
    createdAt: Date;
  } | null;
}

const computeTotals = (
  txns: DepositRowWithDetails["transactions"]
): {
  receivedPaise: number;
  deductedPaise: number;
  adjustedPaise: number;
  refundedPaise: number;
  heldBalancePaise: number;
} => {
  let receivedPaise = 0;
  let deductedPaise = 0;
  let adjustedPaise = 0;
  let refundedPaise = 0;

  for (const t of txns) {
    const p = toPaise(t.amount.toFixed(2));
    if (t.type === "RECEIVED") receivedPaise += p;
    if (t.type === "DEDUCTION") deductedPaise += p;
    if (t.type === "RENT_ADJUSTMENT") adjustedPaise += p;
    if (t.type === "REFUND") refundedPaise += p;
  }

  return {
    receivedPaise,
    deductedPaise,
    adjustedPaise,
    refundedPaise,
    heldBalancePaise:
      receivedPaise - deductedPaise - adjustedPaise - refundedPaise,
  };
};

const toDepositDetail = (row: DepositRowWithDetails): SecurityDepositDetail => {
  const totals = computeTotals(row.transactions);
  const transactions: DepositTransactionRecord[] = row.transactions.map(
    (t) => ({
      id: t.id,
      depositId: t.depositId,
      type: t.type,
      amount: t.amount.toFixed(2),
      reason: t.reason,
      createdAt: t.createdAt,
    })
  );

  const settlement: DepositSettlementRecord | null = row.settlement
    ? {
        id: row.settlement.id,
        depositId: row.settlement.depositId,
        settledOn: row.settlement.settledOn,
        totalReceived: row.settlement.totalReceived.toFixed(2),
        totalDeducted: row.settlement.totalDeducted.toFixed(2),
        totalAdjusted: row.settlement.totalAdjusted.toFixed(2),
        totalRefunded: row.settlement.totalRefunded.toFixed(2),
        remarks: row.settlement.remarks,
        createdAt: row.settlement.createdAt,
      }
    : null;

  return {
    id: row.id,
    tenancyId: row.tenancyId,
    status: row.status,
    totalReceived: fromPaise(totals.receivedPaise),
    totalDeducted: fromPaise(totals.deductedPaise),
    totalAdjusted: fromPaise(totals.adjustedPaise),
    totalRefunded: fromPaise(totals.refundedPaise),
    heldBalance: fromPaise(Math.max(0, totals.heldBalancePaise)),
    transactions,
    settlement,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

/**
 * Data Access Layer for Security Deposit ledgers, transactions, and settlement.
 */
export const createDepositRepository = (
  prisma: PrismaClient
): IDepositRepository => ({
  async findByTenancyForOwner(
    tenancyId: string,
    ownerId: string
  ): Promise<SecurityDepositDetail | null> {
    const row = await prisma.securityDeposit.findFirst({
      where: { tenancyId, tenancy: { ownerId } },
      include: {
        transactions: { orderBy: { createdAt: "asc" } },
        settlement: true,
      },
    });
    return row ? toDepositDetail(row) : null;
  },

  recordTransactionAtomically(
    tenancyId: string,
    ownerId: string,
    data: RecordDepositTransactionInput
  ) {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const tenancy = await tx.tenancy.findFirst({
        where: { id: tenancyId, ownerId },
        select: { id: true, status: true },
      });
      if (!tenancy) {
        throw notFound("Tenancy not found");
      }
      if (tenancy.status === "CANCELLED") {
        throw conflict(
          "Cannot record deposit transaction for a cancelled tenancy"
        );
      }

      let deposit = await tx.securityDeposit.findUnique({
        where: { tenancyId: tenancy.id },
        include: {
          transactions: { orderBy: { createdAt: "asc" } },
          settlement: true,
        },
      });

      if (!deposit) {
        if (data.type !== "RECEIVED") {
          throw notFound("Security deposit ledger not found for this tenancy");
        }
        deposit = await tx.securityDeposit.create({
          data: { tenancyId: tenancy.id, status: "HELD" },
          include: {
            transactions: { orderBy: { createdAt: "asc" } },
            settlement: true,
          },
        });
      }

      if (deposit.settlement || deposit.status === "SETTLED") {
        throw conflict("Security deposit has already been settled");
      }

      const amountPaise = toPaise(data.amount);
      if (amountPaise <= 0) {
        throw badRequest("Deposit transaction amount must be positive");
      }

      const totals = computeTotals(deposit.transactions);
      if (data.type !== "RECEIVED" && amountPaise > totals.heldBalancePaise) {
        throw conflict(
          "Insufficient held security deposit balance for this transaction"
        );
      }

      const createdTxn = await tx.depositTransaction.create({
        data: {
          depositId: deposit.id,
          type: data.type,
          amount: fromPaise(amountPaise),
          reason: data.reason ?? null,
        },
      });

      const nextTxns = [...deposit.transactions, createdTxn];
      const nextTotals = computeTotals(nextTxns);
      const hasOutflow =
        nextTotals.deductedPaise +
          nextTotals.adjustedPaise +
          nextTotals.refundedPaise >
        0;
      const nextStatus: DepositStatus = hasOutflow
        ? "PARTIALLY_SETTLED"
        : "HELD";

      const updatedDeposit = await tx.securityDeposit.update({
        where: { id: deposit.id },
        data: { status: nextStatus },
        include: {
          transactions: { orderBy: { createdAt: "asc" } },
          settlement: true,
        },
      });

      return {
        deposit: toDepositDetail(updatedDeposit),
        transaction: {
          id: createdTxn.id,
          depositId: createdTxn.depositId,
          type: createdTxn.type,
          amount: createdTxn.amount.toFixed(2),
          reason: createdTxn.reason,
          createdAt: createdTxn.createdAt,
        },
      };
    });
  },

  settleAtomically(tenancyId, ownerId, data) {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const deposit = await tx.securityDeposit.findFirst({
        where: { tenancyId, tenancy: { ownerId } },
        include: {
          transactions: { orderBy: { createdAt: "asc" } },
          settlement: true,
        },
      });

      if (!deposit) {
        throw notFound("Security deposit ledger not found for this tenancy");
      }
      if (deposit.settlement || deposit.status === "SETTLED") {
        throw conflict("Security deposit has already been settled");
      }

      const totals = computeTotals(deposit.transactions);

      if (totals.heldBalancePaise > 0) {
        if (!data.refundRemaining) {
          throw conflict(
            "Remaining held deposit balance must be refunded or adjusted before settlement"
          );
        }

        await tx.depositTransaction.create({
          data: {
            depositId: deposit.id,
            type: "REFUND",
            amount: fromPaise(totals.heldBalancePaise),
            reason: data.remarks ?? "Final deposit refund on settlement",
          },
        });
        totals.refundedPaise += totals.heldBalancePaise;
        totals.heldBalancePaise = 0;
      }

      await tx.depositSettlement.create({
        data: {
          depositId: deposit.id,
          settledOn: data.settledOn,
          totalReceived: fromPaise(totals.receivedPaise),
          totalDeducted: fromPaise(totals.deductedPaise),
          totalAdjusted: fromPaise(totals.adjustedPaise),
          totalRefunded: fromPaise(totals.refundedPaise),
          remarks: data.remarks ?? null,
        },
      });

      const settled = await tx.securityDeposit.update({
        where: { id: deposit.id },
        data: { status: "SETTLED" },
        include: {
          transactions: { orderBy: { createdAt: "asc" } },
          settlement: true,
        },
      });

      return toDepositDetail(settled);
    });
  },
});
