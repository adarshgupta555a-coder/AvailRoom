import { forbidden, notFound } from "../errors/appError.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  DepositTransactionRecord,
  IDepositRepository,
  IDepositService,
  RecordDepositTransactionInput,
  SecurityDepositDetail,
  SettleDepositInput,
} from "../interfaces/deposit.js";
import { parseUtcDate } from "../utils/intervals.js";

export interface DepositServiceDeps {
  depositRepo: IDepositRepository;
  auditService: IAuditService;
}

/**
 * Business service for security deposit receipts, deductions, rent adjustments, refunds, and settlement.
 */
export const createDepositService = (
  deps: DepositServiceDeps
): IDepositService => ({
  async getDeposit(
    ownerId: string,
    tenancyId: string
  ): Promise<SecurityDepositDetail> {
    const deposit = await deps.depositRepo.findByTenancyForOwner(
      tenancyId,
      ownerId
    );
    if (!deposit) {
      throw notFound("Security deposit not found");
    }
    return deposit;
  },

  async recordTransaction(
    ownerId: string,
    userPermissions: ReadonlySet<string>,
    tenancyId: string,
    input: RecordDepositTransactionInput
  ): Promise<{
    deposit: SecurityDepositDetail;
    transaction: DepositTransactionRecord;
  }> {
    if (input.type === "RECEIVED") {
      if (!userPermissions.has("deposit.receive")) {
        throw forbidden("Permission deposit.receive is required");
      }
    } else if (!userPermissions.has("deposit.settle")) {
      throw forbidden("Permission deposit.settle is required");
    }

    const result = await deps.depositRepo.recordTransactionAtomically(
      tenancyId,
      ownerId,
      input
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "DEPOSIT_TRANSACTION",
      entityId: result.transaction.id,
      newValues: {
        depositId: result.deposit.id,
        tenancyId,
        type: result.transaction.type,
        amount: result.transaction.amount,
        reason: result.transaction.reason,
        heldBalance: result.deposit.heldBalance,
        status: result.deposit.status,
      },
    });

    return result;
  },

  async settleDeposit(
    ownerId: string,
    tenancyId: string,
    input: SettleDepositInput
  ): Promise<SecurityDepositDetail> {
    const settled = await deps.depositRepo.settleAtomically(
      tenancyId,
      ownerId,
      {
        settledOn: parseUtcDate(input.settledOn),
        refundRemaining: input.refundRemaining,
        remarks: input.remarks,
      }
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "APPROVE",
      entityType: "SECURITY_DEPOSIT",
      entityId: settled.id,
      newValues: {
        tenancyId,
        status: settled.status,
        settledOn: input.settledOn,
        totalReceived: settled.totalReceived,
        totalDeducted: settled.totalDeducted,
        totalAdjusted: settled.totalAdjusted,
        totalRefunded: settled.totalRefunded,
        heldBalance: settled.heldBalance,
      },
    });

    return settled;
  },
});
