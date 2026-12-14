import type {
  DepositStatus,
  DepositTransactionType,
} from "../generated/prisma/enums.js";

export interface DepositTransactionRecord {
  id: string;
  depositId: string;
  type: DepositTransactionType;
  amount: string;
  reason: string | null;
  createdAt: Date;
}

export interface DepositSettlementRecord {
  id: string;
  depositId: string;
  settledOn: Date;
  totalReceived: string;
  totalDeducted: string;
  totalAdjusted: string;
  totalRefunded: string;
  remarks: string | null;
  createdAt: Date;
}

export interface SecurityDepositDetail {
  id: string;
  tenancyId: string;
  status: DepositStatus;
  totalReceived: string;
  totalDeducted: string;
  totalAdjusted: string;
  totalRefunded: string;
  heldBalance: string;
  transactions: DepositTransactionRecord[];
  settlement: DepositSettlementRecord | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RecordDepositTransactionInput {
  type: DepositTransactionType;
  amount: string;
  reason?: string | undefined;
}

export interface SettleDepositInput {
  settledOn: string;
  refundRemaining: boolean;
  remarks?: string | undefined;
}

export interface IDepositRepository {
  findByTenancyForOwner(
    tenancyId: string,
    ownerId: string
  ): Promise<SecurityDepositDetail | null>;
  recordTransactionAtomically(
    tenancyId: string,
    ownerId: string,
    data: RecordDepositTransactionInput
  ): Promise<{
    deposit: SecurityDepositDetail;
    transaction: DepositTransactionRecord;
  }>;
  settleAtomically(
    tenancyId: string,
    ownerId: string,
    data: {
      settledOn: Date;
      refundRemaining: boolean;
      remarks?: string | undefined;
    }
  ): Promise<SecurityDepositDetail>;
}

export interface IDepositService {
  getDeposit(
    ownerId: string,
    tenancyId: string
  ): Promise<SecurityDepositDetail>;
  recordTransaction(
    ownerId: string,
    userPermissions: ReadonlySet<string>,
    tenancyId: string,
    input: RecordDepositTransactionInput
  ): Promise<{
    deposit: SecurityDepositDetail;
    transaction: DepositTransactionRecord;
  }>;
  settleDeposit(
    ownerId: string,
    tenancyId: string,
    input: SettleDepositInput
  ): Promise<SecurityDepositDetail>;
}
