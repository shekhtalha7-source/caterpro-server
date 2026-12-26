import { ObjectId } from "mongodb";
import AppError from "../../errors/AppError.js";
import { UserRepository } from "../user/user.repository.js";
import { ActivityRepository } from "./activity.repository.js";
import {
  ACTIVITY_ACTIONS,
  ACTIVITY_ENTITY_TYPES,
  type ActivityAction,
  type ActivityEntityType,
  type ActivityListResult,
  type ActivityQueryOptions,
  type ActivityStatistics,
  type IActivity,
  type LogActivityInput,
} from "./activity.interface.js";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const VALID_ACTIONS = new Set<string>(ACTIVITY_ACTIONS);
const VALID_ENTITY_TYPES = new Set<string>(ACTIVITY_ENTITY_TYPES);

// Safely parse a string/ObjectId into an ObjectId
const toObjectId = (value: string | ObjectId): ObjectId | null => {
  if (value instanceof ObjectId) {
    return value;
  }

  if (typeof value === "string" && ObjectId.isValid(value)) {
    return new ObjectId(value);
  }

  return null;
};

// Parse and validate pagination + filter query parameters
const parseActivityQuery = (
  query: Record<string, unknown>
): ActivityQueryOptions => {
  let page = DEFAULT_PAGE;
  let limit = DEFAULT_LIMIT;

  if (query.page !== undefined) {
    if (typeof query.page !== "string" || !/^\d+$/.test(query.page.trim())) {
      throw new AppError(400, "Page must be a positive integer");
    }

    page = Number(query.page.trim());

    if (!Number.isSafeInteger(page) || page < 1) {
      throw new AppError(400, "Page must be a positive integer");
    }
  }

  if (query.limit !== undefined) {
    if (typeof query.limit !== "string" || !/^\d+$/.test(query.limit.trim())) {
      throw new AppError(400, "Limit must be an integer between 1 and 100");
    }

    limit = Number(query.limit.trim());

    if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
      throw new AppError(400, "Limit must be an integer between 1 and 100");
    }
  }

  const options: ActivityQueryOptions = { page, limit };

  if (query.action !== undefined && query.action !== "") {
    if (typeof query.action !== "string") {
      throw new AppError(400, "Invalid action filter");
    }

    const action = query.action.trim();

    if (!VALID_ACTIONS.has(action)) {
      throw new AppError(400, "Invalid action filter");
    }

    options.action = action as ActivityAction;
  }

  if (query.entityType !== undefined && query.entityType !== "") {
    if (typeof query.entityType !== "string") {
      throw new AppError(400, "Invalid entityType filter");
    }

    const entityType = query.entityType.trim();

    if (!VALID_ENTITY_TYPES.has(entityType)) {
      throw new AppError(400, "Invalid entityType filter");
    }

    options.entityType = entityType as ActivityEntityType;
  }

  return options;
};

// Record an activity after a business operation succeeds.
// Logging failures are caught and reported without failing the caller.
const logActivity = async (input: LogActivityInput): Promise<void> => {
  try {
    const entityId = toObjectId(input.entityId);

    if (!entityId) {
      console.error(
        `Activity logging skipped: invalid entityId for action ${input.action}`
      );
      return;
    }

    let actorId: ObjectId | undefined;

    if (input.actorId !== undefined) {
      const parsedActorId = toObjectId(input.actorId);

      if (!parsedActorId) {
        console.error(
          `Activity logging skipped: invalid actorId for action ${input.action}`
        );
        return;
      }

      actorId = parsedActorId;
    }

    let actorName = input.actorName?.trim();

    if (!actorName && actorId) {
      const actor = await UserRepository.findUserById(actorId.toString());
      actorName = actor?.name?.trim();
    }

    if (!actorName) {
      actorName = input.actorRole === "system" ? "System" : "Unknown User";
    }

    const description = input.description.trim().slice(0, 500);

    const activity: IActivity = {
      ...(actorId ? { actorId } : {}),
      actorName,
      actorRole: input.actorRole,
      action: input.action,
      entityType: input.entityType,
      entityId,
      description,
      createdAt: new Date(),
    };

    await ActivityRepository.createActivity(activity);
  } catch (error) {
    console.error("Failed to record activity log:", error);
  }
};

// 1, Get paginated activities (admin only, newest first)
const getActivities = async (
  query: Record<string, unknown>
): Promise<ActivityListResult> => {
  const options = parseActivityQuery(query);

  return ActivityRepository.findActivitiesWithPagination(options);
};

// 2, Get activity statistics (admin only)
const getActivityStatistics = async (): Promise<ActivityStatistics> => {
  return ActivityRepository.getActivityStatistics();
};

export const ActivityService = {
  logActivity,
  getActivities,
  getActivityStatistics,
};
