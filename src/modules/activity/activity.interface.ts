import type { ObjectId } from "mongodb";
import type { Role } from "../../types/express.js";

// Allowed activity actions across the platform
export const ACTIVITY_ACTIONS = [
  "USER_REGISTERED",
  "USER_APPROVED",
  "USER_REJECTED",
  "USER_SUSPENDED",
  "USER_ACTIVATED",
  "USER_ROLE_CHANGED",
  "CATEGORY_CREATED",
  "CATEGORY_UPDATED",
  "CATEGORY_DELETED",
  "PACKAGE_CREATED",
  "PACKAGE_UPDATED",
  "PACKAGE_DELETED",
  "BOOKING_CREATED",
  "BOOKING_CONFIRMED",
  "BOOKING_CANCELLED",
  "BOOKING_STATUS_CHANGED",
  "PAYMENT_SUCCEEDED",
  "PAYMENT_FAILED",
  "REVIEW_SUBMITTED",
  "MENU_CREATED",
  "MENU_UPDATED",
  "MENU_ACTIVATED",
  "MENU_DEACTIVATED",
  "MENU_DELETED",
  "REVIEW_UPDATED",
"REVIEW_DELETED",
] as const;

export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

// Allowed entity types for activity logging
export const ACTIVITY_ENTITY_TYPES = [
  "user",
  "category",
  "package",
  "booking",
  "payment",
  "review",
  "menu",
] as const;

export type ActivityEntityType = (typeof ACTIVITY_ENTITY_TYPES)[number];

// Actor roles: application roles or "system" for webhook/background events
export type ActivityActorRole = Role | "system";

// Activity document stored in the "activities" collection
export interface IActivity {
  _id?: ObjectId;
  actorId?: ObjectId;
  actorName: string;
  actorRole: ActivityActorRole;
  action: ActivityAction;
  entityType: ActivityEntityType;
  entityId: ObjectId;
  description: string;
  createdAt: Date;
}

// Internal input used by services when recording an activity
export interface LogActivityInput {
  actorId?: string | ObjectId;
  actorName?: string;
  actorRole: ActivityActorRole;
  action: ActivityAction;
  entityType: ActivityEntityType;
  entityId: string | ObjectId;
  description: string;
}

// Validated query options for listing activities
export interface ActivityQueryOptions {
  page: number;
  limit: number;
  action?: ActivityAction;
  entityType?: ActivityEntityType;
}

// Pagination metadata matching repository conventions
export interface ActivityPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// Paginated activities response
export interface ActivityListResult {
  data: IActivity[];
  pagination: ActivityPagination;
}

// Admin dashboard activity statistics
export interface ActivityStatistics {
  totalActivities: number;
  userActivities: number;
  bookingActivities: number;
  packageActivities: number;
  categoryActivities: number;
  paymentActivities: number;
  reviewActivities: number;
}
