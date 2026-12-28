import type { Request, Response } from "express";
import { RevenueService } from "./revenue.service.js";
import sendResponse from "../../utils/sendResponse.js";

// 1. Overall manager revenue report (admin only)
const getManagerRevenue = async (
  req: Request,
  res: Response
) => {
  const report = await RevenueService.getManagerRevenue({
    startDate: req.query.startDate,
    endDate: req.query.endDate,
  });

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Manager revenue report retrieved successfully",
    data: report,
  });
};

// 2. Individual manager revenue detail (admin only)
const getManagerRevenueDetail = async (
  req: Request<{ managerId: string }>,
  res: Response
) => {
  const detail = await RevenueService.getManagerRevenueDetail(
    req.params.managerId,
    {
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    }
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message:
      "Manager revenue detail retrieved successfully",
    data: detail,
  });
};

export const RevenueController = {
  getManagerRevenue,
  getManagerRevenueDetail,
};
