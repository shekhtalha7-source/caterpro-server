import { ObjectId } from "mongodb";
import AppError from "../../errors/AppError.js";
import { RevenueRepository } from "./revenue.repository.js";
import type {
  ManagerPaymentRow,
  ManagerRevenueDetail,
  ManagerRevenueReport,
  ManagerRevenueRow,
  RevenueDateRange,
  RevenueTotals,
} from "./revenue.interface.js";

// ---------------------------------------------------------------
// Date range validation
// ---------------------------------------------------------------

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// Accepts "YYYY-MM-DD" (preferred) or any full ISO datetime.
const parseDateParam = (
  value: unknown,
  fieldName: "startDate" | "endDate"
): Date | null => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string") {
    throw new AppError(400, `${fieldName} must be a single date string`);
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  if (DATE_ONLY_REGEX.test(trimmed)) {
    // Normalize date-only strings to UTC midnight so the range
    // is stable regardless of the server timezone.
    const [year, month, day] = trimmed.split("-").map(Number);

    const date = new Date(Date.UTC(year, month - 1, day));

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      throw new AppError(400, `Invalid ${fieldName}. Use YYYY-MM-DD`);
    }

    return date;
  }

  const date = new Date(trimmed);

  if (Number.isNaN(date.getTime())) {
    throw new AppError(400, `Invalid ${fieldName}. Use YYYY-MM-DD`);
  }

  return date;
};

// Inclusive range: a date-only endDate is extended to the end of
// that UTC day so the last day is not excluded from the report.
const validateDateRange = (
  startDateRaw: unknown,
  endDateRaw: unknown
): RevenueDateRange => {
  const startDate = parseDateParam(startDateRaw, "startDate");
  let endDate = parseDateParam(endDateRaw, "endDate");

  if (
    startDate &&
    endDate &&
    typeof endDateRaw === "string" &&
    DATE_ONLY_REGEX.test(endDateRaw.trim())
  ) {
    endDate = new Date(endDate.getTime() + 24 * 60 * 60 * 1000 - 1);
  }

  if (
    startDate &&
    endDate &&
    startDate.getTime() > endDate.getTime()
  ) {
    throw new AppError(
      400,
      "startDate cannot be after endDate"
    );
  }

  return { startDate, endDate };
};

const serializeDateRange = (range: RevenueDateRange) => ({
  startDate: range.startDate ? range.startDate.toISOString() : null,
  endDate: range.endDate ? range.endDate.toISOString() : null,
});

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------

const round2 = (value: number): number =>
  Math.round(value * 100) / 100;

const emptyTotals = (): RevenueTotals => ({
  totalBookings: 0,
  successfulPayments: 0,
  grossPaidRevenue: 0,
  refundAmount: 0,
  netRevenue: 0,
});

const totalsFrom = (
  bookings: number,
  payments: number,
  gross: number,
  refunds: number
): RevenueTotals => ({
  totalBookings: bookings,
  successfulPayments: payments,
  grossPaidRevenue: round2(gross),
  refundAmount: round2(refunds),
  netRevenue: round2(gross - refunds),
});

const addTotals = (
  target: RevenueTotals,
  source: RevenueTotals
): RevenueTotals => ({
  totalBookings: target.totalBookings + source.totalBookings,
  successfulPayments:
    target.successfulPayments + source.successfulPayments,
  grossPaidRevenue: round2(
    target.grossPaidRevenue + source.grossPaidRevenue
  ),
  refundAmount: round2(target.refundAmount + source.refundAmount),
  netRevenue: round2(target.netRevenue + source.netRevenue),
});

// ---------------------------------------------------------------
// 1. Overall report: every manager + totals + unattributed bucket
// ---------------------------------------------------------------

const getManagerRevenue = async (query: {
  startDate?: unknown;
  endDate?: unknown;
}): Promise<ManagerRevenueReport> => {
  const range = validateDateRange(
    query.startDate,
    query.endDate
  );

  const [managers, paymentTotals, bookingTotals] =
    await Promise.all([
      RevenueRepository.findManagerProfiles(),
      RevenueRepository.aggregatePaymentTotalsByManager(range),
      RevenueRepository.aggregateBookingTotalsByManager(range),
    ]);

  // Index aggregate results by manager id (string or null).
  const paymentsById = new Map(
    paymentTotals.map((row) => [row._id, row])
  );
  const bookingsById = new Map(
    bookingTotals.map((row) => [row._id, row])
  );

  const knownManagerIds = new Set(
    managers
      .map((manager) =>
        manager._id ? manager._id.toString() : null
      )
      .filter((id): id is string => id !== null)
  );

  // One row per current catering manager (including zero-activity ones)
  const managerRows: ManagerRevenueRow[] = managers
    .map((manager) => {
      const managerId = manager._id
        ? manager._id.toString()
        : "";

      const paymentRow = paymentsById.get(managerId);
      const bookingRow = bookingsById.get(managerId);

      const totals = totalsFrom(
        bookingRow?.totalBookings ?? 0,
        paymentRow?.successfulPayments ?? 0,
        paymentRow?.grossPaidRevenue ?? 0,
        paymentRow?.refundAmount ?? 0
      );

      return {
        managerId,
        name: manager.name,
        email: manager.email,
        ...totals,
      };
    })
    .filter((row) => row.managerId !== "")
    .sort(
      (a, b) =>
        b.netRevenue - a.netRevenue ||
        a.name.localeCompare(b.name)
    );

  // Anything that does not map to a current catering manager:
  // orphan payments, bookings whose manager was deleted, or
  // manager ids that are not cateringManager accounts.
  const unattributed = emptyTotals();

  for (const [managerId, paymentRow] of paymentsById) {
    if (managerId && knownManagerIds.has(managerId)) {
      continue;
    }

    unattributed.successfulPayments += paymentRow.successfulPayments;
    unattributed.grossPaidRevenue += paymentRow.grossPaidRevenue;
    unattributed.refundAmount += paymentRow.refundAmount;
  }

  for (const [managerId, bookingRow] of bookingsById) {
    if (managerId && knownManagerIds.has(managerId)) {
      continue;
    }

    unattributed.totalBookings += bookingRow.totalBookings;
  }

  unattributed.grossPaidRevenue = round2(
    unattributed.grossPaidRevenue
  );
  unattributed.refundAmount = round2(unattributed.refundAmount);
  unattributed.netRevenue = round2(
    unattributed.grossPaidRevenue - unattributed.refundAmount
  );

  // Summary covers everything in the range (manager rows +
  // unattributed) so no money ever disappears from the totals.
  let summary: RevenueTotals = emptyTotals();

  for (const row of managerRows) {
    summary = addTotals(summary, row);
  }

  summary = addTotals(summary, unattributed);

  return {
    dateRange: serializeDateRange(range),
    currency: "BDT",
    summary: {
      totalManagers: managerRows.length,
      ...summary,
    },
    managers: managerRows,
    unattributed,
  };
};

// ---------------------------------------------------------------
// 2. Individual manager report
// ---------------------------------------------------------------

const getManagerRevenueDetail = async (
  managerId: string,
  query: { startDate?: unknown; endDate?: unknown }
): Promise<ManagerRevenueDetail> => {
  if (!managerId || !ObjectId.isValid(managerId)) {
    throw new AppError(400, "Invalid manager ID");
  }

  const range = validateDateRange(
    query.startDate,
    query.endDate
  );

  const manager =
    await RevenueRepository.findManagerProfile(managerId);

  if (!manager || !manager._id) {
    throw new AppError(404, "Catering manager not found");
  }

  const [paymentTotals, bookingTotals, payments] =
    await Promise.all([
      RevenueRepository.aggregatePaymentTotalsByManager(range),
      RevenueRepository.aggregateBookingTotalsByManager(range),
      RevenueRepository.findManagerPayments(
        managerId,
        range
      ),
    ]);

  const paymentRow = paymentTotals.find(
    (row) => row._id === managerId
  );
  const bookingRow = bookingTotals.find(
    (row) => row._id === managerId
  );

  const totals = totalsFrom(
    bookingRow?.totalBookings ?? 0,
    paymentRow?.successfulPayments ?? 0,
    paymentRow?.grossPaidRevenue ?? 0,
    paymentRow?.refundAmount ?? 0
  );

  const paymentRows: ManagerPaymentRow[] = payments.map(
    (payment) => ({
      bookingId: payment.bookingId.toString(),
      amount: round2(payment.amount),
      currency: payment.currency,
      status: payment.status,
      paidAt: payment.paidAt
        ? payment.paidAt.toISOString()
        : null,
      recordedAt: payment.createdAt.toISOString(),
    })
  );

  return {
    dateRange: serializeDateRange(range),
    currency: "BDT",
    manager: {
      managerId,
      name: manager.name,
      email: manager.email,
    },
    totals,
    payments: paymentRows,
  };
};

export const RevenueService = {
  getManagerRevenue,
  getManagerRevenueDetail,
};
