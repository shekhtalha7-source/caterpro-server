import { ObjectId } from "mongodb";
import AppError from "../../errors/AppError.js";
import { FavoriteRepository } from "./favorite.repository.js";
import { PackageRepository } from "../package/package.repository.js";

// Add Favorite
const addFavorite = async (
  customerId: string,
  packageId: string
) => {
  // Validate MongoDB ObjectId
  if (!ObjectId.isValid(packageId)) {
    throw new AppError(400, "Invalid package ID");
  }

  // Check whether package exists
  const packageData = await PackageRepository.findPackageById(packageId);

  if (!packageData) {
    throw new AppError(404, "Package not found");
  }

  // Only available packages can be added
  if (!packageData.isAvailable) {
    throw new AppError(400, "This package is currently unavailable");
  }

  // Check duplicate favorite
  const existingFavorite = await FavoriteRepository.findFavorite(
    customerId,
    packageId
  );

  if (existingFavorite) {
    throw new AppError(409, "Package already added to favorites");
  }

  // Save favorite
  return FavoriteRepository.addFavorite(customerId, packageId);
};

// Get Customer Favorites
const getMyFavorites = async (customerId: string) => {
  const favorites =
    await FavoriteRepository.findFavoritesByCustomer(customerId);

  // Get package information for each favorite
  const favoritePackages = await Promise.all(
    favorites.map(async (favorite) => {
      const packageData = await PackageRepository.findPackageById(
        favorite.packageId.toString()
      );

      return {
        favoriteId: favorite._id,
        createdAt: favorite.createdAt,
        package: packageData,
      };
    })
  );

  // Remove deleted packages from response
  return favoritePackages.filter((item) => item.package !== null);
};

// Remove Favorite
const removeFavorite = async (
  customerId: string,
  packageId: string
) => {
  if (!ObjectId.isValid(packageId)) {
    throw new AppError(400, "Invalid package ID");
  }

  const existingFavorite = await FavoriteRepository.findFavorite(
    customerId,
    packageId
  );

  if (!existingFavorite) {
    throw new AppError(404, "Favorite not found");
  }

  return FavoriteRepository.removeFavorite(customerId, packageId);
};

// Export Service
export const FavoriteService = {
  addFavorite,
  getMyFavorites,
  removeFavorite,
};