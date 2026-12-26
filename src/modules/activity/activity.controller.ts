import type { Request, Response } from "express";
import { ActivityService } from "./activity.service.js";
import sendResponse from "../../utils/sendResponse.js";

// 1, Get paginated activities (admin only)
const getActivities = async (req: Request, res: Response) => {
  const result = await ActivityService.getActivities(
    req.query as Record<string, unknown>
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Activities retrieved successfully",
    data: result,
  });
};

// 2, Get activity statistics (admin only)
const getActivityStatistics = async (_req: Request, res: Response) => {
  const statistics = await ActivityService.getActivityStatistics();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Activity statistics retrieved successfully",
    data: statistics,
  });
};

export const ActivityController = {
  getActivities,
  getActivityStatistics,
};
