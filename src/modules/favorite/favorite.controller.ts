import type { Request, Response } from "express";
import { FavoriteService } from "./favorite.service.js";
import sendResponse from "../../utils/sendResponse.js";

// Add Favorite
const addFavorite = async (req: Request, res: Response) => {
    const packageId = req.params.packageId as string;
  const customerId = req.user.id;
 

  const result = await FavoriteService.addFavorite(
    customerId,
    packageId
  );

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Package added to favorites successfully",
    data: result,
  });
};

// Get My Favorites
const getMyFavorites = async (req: Request, res: Response) => {
  const customerId = req.user.id;

  const result = await FavoriteService.getMyFavorites(customerId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Favorites retrieved successfully",
    data: result,
  });
};

// Remove Favorite
const removeFavorite = async (req: Request, res: Response) => {
  const customerId = req.user.id;
  const packageId = req.params.packageId as string;

  await FavoriteService.removeFavorite(customerId, packageId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Package removed from favorites successfully",
    data: null,
  });
};

// Export Controller
export const FavoriteController = {
  addFavorite,
  getMyFavorites,
  removeFavorite,
};