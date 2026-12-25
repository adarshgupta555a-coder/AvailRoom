const DEFAULT_DUE_DAYS_AFTER_ISSUE = 7;

/**
 * Due date for a monthly invoice: the tenancy's dueDay in the billing month, or
 * a few days after issue when none is set. Never earlier than the issue date.
 */
export const resolveInvoiceDueDate = (input: {
  dueDay: number | null | undefined;
  billingYear: number;
  billingMonth: number;
  issueDate: Date;
  daysAfterIssue?: number | undefined;
}): Date => {
  if (!input.dueDay) {
    const fallback = new Date(input.issueDate.getTime());
    fallback.setUTCDate(
      fallback.getUTCDate() +
        (input.daysAfterIssue ?? DEFAULT_DUE_DAYS_AFTER_ISSUE)
    );
    return fallback;
  }
  const due = Date.UTC(input.billingYear, input.billingMonth - 1, input.dueDay);
  return new Date(Math.max(due, input.issueDate.getTime()));
};
