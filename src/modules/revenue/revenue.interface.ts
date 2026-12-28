import type { PaymentStatus } from "../payment/payment.interface.js";

// Validated date range applied to every revenue query.
// null means "no bound on that side".
export interface RevenueDateRange {
  startDate: Date | null;
  endDate: Date | null;
}

// Shared money/count totals used by summary, per-manager rows
// and the unattributed bucket.
export interface RevenueTotals {
  totalBookings: number;
  successfulPayments: number;
  grossPaidRevenue: number;
  refundAmount: number;
  netRevenue: number;
}

// One row of the manager revenue table
export interface ManagerRevenueRow extends RevenueTotals {
  managerId: string;
  name: string;
  email: string;
}

// Revenue that could not be attributed to any current catering manager
// (payment without a booking, booking whose manager was deleted, etc).
// Reported separately instead of guessed.
export type UnattributedRevenue = RevenueTotals;

// Response of GET /api/revenue/managers
export interface ManagerRevenueReport {
  dateRange: {
    startDate: string | null;
    endDate: string | null;
  };
  currency: "BDT";
  summary: RevenueTotals & {
    totalManagers: number;
  };
  managers: ManagerRevenueRow[];
  unattributed: UnattributedRevenue;
}

// A single successful payment shown in the manager detail view
export interface ManagerPaymentRow {
  bookingId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paidAt: string | null;
  recordedAt: string;
}

// Response of GET /api/revenue/managers/:managerId
export interface ManagerRevenueDetail {
  dateRange: {
    startDate: string | null;
    endDate: string | null;
  };
  currency: "BDT";
  manager: {
    managerId: string;
    name: string;
    email: string;
  };
  totals: RevenueTotals;
  payments: ManagerPaymentRow[];
}
