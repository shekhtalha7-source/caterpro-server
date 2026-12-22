import { ObjectId } from "mongodb";
import { PackageRepository } from "./package.repository.js";
import AppError from "../../errors/AppError.js";
import { IPackage, UpdatePackageInput } from "./package.interface.js";
import { CategoryRepository } from "../category/category.repository.js";

// 1,Get all packages
const getAllPackages = async () => {
  const packages = await PackageRepository.findAllPackages();

  return packages;
};

// 2,Get available packages
const getAvailablePackages = async () => {
  const packages = await PackageRepository.findAvailablePackages();

  return packages;
};
//3, Get Package By ID
const getPackageById = async (id: string) => {
  // Check valid MongoDB ObjectId
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid package ID");
  }

  // Find package by ID
  const packageData = await PackageRepository.findPackageById(id);

  // Check package exists
  if (!packageData) {
    throw new AppError(404, "Package not found");
  }

  return packageData;
};
//4, Get Packages By Manager
const getPackagesByManager = async (managerId: string) => {
  const packages = await PackageRepository.findPackagesByManager(managerId);

  return packages;
};
//5, Get Packages By Category
const getPackagesByCategory = async (categoryId: string) => {
  // Check valid MongoDB ObjectId
  if (!ObjectId.isValid(categoryId)) {
    throw new AppError(400, "Invalid category ID");
  }

  // Find packages by category
  const packages =
    await PackageRepository.findPackagesByCategory(categoryId);

  return packages;
};
//6, Create Package
const createPackage = async (managerId: string, payload: UpdatePackageInput) => {
  const categoryId = payload.categoryId.toString();
  if (!ObjectId.isValid(categoryId)) throw new AppError(400, "Invalid category ID");

  // Check category exists and is active
  const category = await CategoryRepository.findCategoryById(categoryId);
  if (!category) throw new AppError(404, "Category not found");
  if (!category.isActive) throw new AppError(400, "This category is currently inactive");

  // Prepare and save package
  const now = new Date();
  const packageData: IPackage = { ...payload, managerId, createdAt: now, updatedAt: now };

  return PackageRepository.createPackage(packageData);
};
// 7,Update Package
// Update Package
const updatePackage = async (
  slug: string,
  managerId: string,
  payload: UpdatePackageInput
) => {
  const normalizedSlug = slug.trim().toLowerCase();

  if (!normalizedSlug) {
    throw new AppError(400, "Invalid package slug");
  }

  // Check package exists
  const existingPackage =
    await PackageRepository.findPackageById(normalizedSlug);

  if (!existingPackage) {
    throw new AppError(404, "Package not found");
  }

  // Check package ownership
  if (existingPackage.managerId !== managerId) {
    throw new AppError(
      403,
      "You cannot update another manager's package"
    );
  }

  // Validate category if categoryId is updated
  if (payload.categoryId) {
    const categoryId = payload.categoryId.toString();

    if (!ObjectId.isValid(categoryId)) {
      throw new AppError(400, "Invalid category ID");
    }

    const category =
      await CategoryRepository.findCategoryById(categoryId);

    if (!category) {
      throw new AppError(404, "Category not found");
    }

    if (!category.isActive) {
      throw new AppError(400, "Category is inactive");
    }
  }

  // Update package
  const updatedPackage =
    await PackageRepository.updatePackageById(
      normalizedSlug,
      payload
    );

  return updatedPackage;
};
//8, Delete Package (Soft Delete)
const deletePackage = async (
  id: string,
  managerId: string
) => {
  // Validate Package ID
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid package ID");
  }

  // Find Existing Package
  const existingPackage = await PackageRepository.findPackageById(id);

  if (!existingPackage) {
    throw new AppError(404, "Package not found");
  }

  // Check Package Ownership
  if (existingPackage.managerId !== managerId) {
    throw new AppError(403, "You cannot delete another manager's package");
  }

  // Make Package Unavailable
  const result = await PackageRepository.updatePackage(id, {
    isAvailable: false,
  });

  return result;
};
//9, Get Packages With Pagination
const getPackagesWithPagination = async (
  page: number,
  limit: number
) => {
  // Validate Pagination
  if (!Number.isInteger(page) || page < 1) {
    throw new AppError(400, "Page must be a positive integer");
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(400, "Limit must be between 1 and 100");
  }

  // Get Paginated Packages
  const result = await PackageRepository.findPackagesWithPagination(
    page,
    limit
  );

  return result;
};
//10, Search Packages
const searchPackages = async (searchTerm: string) => {
  // Remove Extra Spaces
  const trimmedSearchTerm = searchTerm.trim();

  // Validate Search Term
  if (!trimmedSearchTerm) {
    throw new AppError(400, "Search term cannot be empty");
  }

  // Search Packages
  const packages = await PackageRepository.searchPackages(
    trimmedSearchTerm
  );

  return packages;
};
//11, Search Packages With Pagination
const searchPackagesWithPagination = async (
  searchTerm: string,
  page: number,
  limit: number
) => {
  // Validate Search Term
  const trimmedSearchTerm = searchTerm.trim();

  if (!trimmedSearchTerm) {
    throw new AppError(400, "Search term cannot be empty");
  }

  // Validate Page
  if (!Number.isInteger(page) || page < 1) {
    throw new AppError(400, "Page must be a positive integer");
  }

  // Validate Limit
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(400, "Limit must be between 1 and 100");
  }

  // Search Packages With Pagination
  const result = await PackageRepository.searchPackagesWithPagination(
    trimmedSearchTerm,
    page,
    limit
  );

  return result;
};
//12, Get Latest Packages
const getLatestPackages = async () => {
  const packages = await PackageRepository.findLatestPackages();

  return packages;
};
//12, Get Limited Packages
const getLimitedPackages = async (limit: number) => {
  // Validate Limit
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(400, "Limit must be between 1 and 100");
  }

  // Get Limited Packages
  const packages = await PackageRepository.findLimitedPackages(limit);

  return packages;
};
// Get Package Statistics
const getPackageStatistics = async () => {
  const statistics = await PackageRepository.getPackageStatistics();

  return statistics;
};
export const PackageService = {
  getAllPackages,
  getAvailablePackages,
   getPackageById,
    getPackagesByManager,
     getPackagesByCategory,
     createPackage,
     updatePackage,
     deletePackage,
     getPackagesWithPagination,
       searchPackages,
       searchPackagesWithPagination,
         getLatestPackages,
         getLimitedPackages,
         getPackageStatistics,
};