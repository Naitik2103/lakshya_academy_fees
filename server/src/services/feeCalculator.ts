import { FeeStatus, PaymentRecordStatus, Prisma } from '@prisma/client';

export interface FeeFormulaInput {
  baseAmount: number;
  additionalCharges: number;
  discountAmount: number;
  scholarshipAmount?: number;
  lateFeeAmount?: number;
  verifiedPaymentsTotal: number;
  dueDate: Date;
  now?: Date;
}

export interface FeeFormulaResult {
  totalPayable: number;
  paidAmount: number;
  remainingAmount: number;
  status: FeeStatus;
}

export function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

/**
 * Computes payable, paid, remaining balance, and fee status.
 * Remaining Fees = Total Fees + Additional Charges (+ Late Fees) - Discounts (- Scholarships) - Total Verified Payments.
 */
export function computeFeeLedger(input: FeeFormulaInput): FeeFormulaResult {
  const base = Number(input.baseAmount || 0);
  const additional = Number(input.additionalCharges || 0);
  const lateFee = Number(input.lateFeeAmount || 0);
  const discount = Number(input.discountAmount || 0);
  const scholarship = Number(input.scholarshipAmount || 0);
  const paid = roundMoney(Number(input.verifiedPaymentsTotal || 0));

  const totalPayable = roundMoney(Math.max(0, base + additional + lateFee - discount - scholarship));
  const remainingAmount = roundMoney(Math.max(0, totalPayable - paid));
  const now = input.now ?? new Date();

  let status: FeeStatus = FeeStatus.PENDING;
  if (remainingAmount <= 0 && totalPayable > 0) {
    status = FeeStatus.PAID;
  } else if (remainingAmount <= 0 && totalPayable === 0) {
    status = FeeStatus.PAID;
  } else if (input.dueDate < now) {
    status = FeeStatus.OVERDUE;
  } else if (paid > 0) {
    status = FeeStatus.PARTIAL;
  }

  return {
    totalPayable,
    paidAmount: paid,
    remainingAmount,
    status,
  };
}

export async function recalculateAssignmentTx(
  tx: Prisma.TransactionClient,
  feeAssignmentId: string
) {
  const assignment = await tx.studentFeeAssignment.findUniqueOrThrow({
    where: { id: feeAssignmentId },
    include: {
      payments: {
        where: { status: PaymentRecordStatus.VERIFIED },
        select: { amount: true },
      },
    },
  });

  const verifiedTotal = assignment.payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const computed = computeFeeLedger({
    baseAmount: Number(assignment.baseAmount),
    additionalCharges: Number(assignment.additionalCharges),
    discountAmount: Number(assignment.discountAmount),
    scholarshipAmount: Number(assignment.scholarshipAmount),
    lateFeeAmount: Number(assignment.lateFeeAmount),
    verifiedPaymentsTotal: verifiedTotal,
    dueDate: assignment.dueDate,
  });

  return tx.studentFeeAssignment.update({
    where: { id: feeAssignmentId },
    data: {
      totalPayable: computed.totalPayable,
      paidAmount: computed.paidAmount,
      remainingAmount: computed.remainingAmount,
      status: computed.status,
    },
  });
}
