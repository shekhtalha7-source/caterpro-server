import type { Filter } from "mongodb";
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import type {
  ActivityListResult,
  ActivityQueryOptions,
  ActivityStatistics,
  IActivity,
} from "./activity.interface.js";

const getActivityCollection = async () => {
  const db = await connectDB();

  return db.collection<IActivity>(COLLECTIONS.ACTIVITIES);
};

// Create Activity record
const createActivity = async (payload: IActivity) => {
  const collection = await getActivityCollection();

  return collection.insertOne(payload);
};

// Find Activities with pagination and filtering (newest first)
const findActivitiesWithPagination = async (
  options: ActivityQueryOptions
): Promise<ActivityListResult> => {
  const collection = await getActivityCollection();

  const { page, limit, action, entityType } = options;
  const skip = (page - 1) * limit;

  const filter: Filter<IActivity> = {};

  if (action) {
    filter.action = action;
  }

  if (entityType) {
    filter.entityType = entityType;
  }

  const [activities, total] = await Promise.all([
    collection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    collection.countDocuments(filter),
  ]);

  return {
    data: activities,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// Get Activity Statistics (single aggregation)
const getActivityStatistics = async (): Promise<ActivityStatistics> => {
  const collection = await getActivityCollection();

  const result = await collection
    .aggregate<ActivityStatistics>([
      {
        $group: {
          _id: null,
          totalActivities: { $sum: 1 },
          userActivities: {
            $sum: { $cond: [{ $eq: ["$entityType", "user"] }, 1, 0] },
          },
          bookingActivities: {
            $sum: { $cond: [{ $eq: ["$entityType", "booking"] }, 1, 0] },
          },
          packageActivities: {
            $sum: { $cond: [{ $eq: ["$entityType", "package"] }, 1, 0] },
          },
          categoryActivities: {
            $sum: { $cond: [{ $eq: ["$entityType", "category"] }, 1, 0] },
          },
          paymentActivities: {
            $sum: { $cond: [{ $eq: ["$entityType", "payment"] }, 1, 0] },
          },
          reviewActivities: {
            $sum: { $cond: [{ $eq: ["$entityType", "review"] }, 1, 0] },
          },
        },
      },
      {
        $project: {
          _id: 0,
          totalActivities: 1,
          userActivities: 1,
          bookingActivities: 1,
          packageActivities: 1,
          categoryActivities: 1,
          paymentActivities: 1,
          reviewActivities: 1,
        },
      },
    ])
    .toArray();

  return (
    result[0] ?? {
      totalActivities: 0,
      userActivities: 0,
      bookingActivities: 0,
      packageActivities: 0,
      categoryActivities: 0,
      paymentActivities: 0,
      reviewActivities: 0,
    }
  );
};

export const ActivityRepository = {
  getCollection: getActivityCollection,
  createActivity,
  findActivitiesWithPagination,
  getActivityStatistics,
};
