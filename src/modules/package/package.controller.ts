import type { Request, Response } from "express";
import { PackageService } from "./package.service.js";
import  sendResponse  from "../../utils/sendResponse.js";

// 1, Get All Packages
const getAllPackages = async (
  req: Request,
  res: Response
) => {
  const packages = await PackageService.getAllPackages();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Packages retrieved successfully",
    data: packages,
  });
};

// 2, Get Available Packages
const getAvailablePackages = async (
  req: Request,
  res: Response
) => {
  const packages = await PackageService.getAvailablePackages();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Available packages retrieved successfully",
    data: packages,
  });
};

// 3, Get Package By Slug
const getPackageBySlug = async (
  req: Request<{ slug: string }>,
  res: Response
) => {
  const { slug } = req.params;

  const packageData = await PackageService.getPackageBySlug(slug);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Package retrieved successfully",
    data: packageData,
  });
};

// 4, Get Packages By Manager (always the logged-in manager's own packages)
const getPackagesByManager = async (
  req: Request,
  res: Response
) => {
  const managerId = req.user.id;

  const packages = await PackageService.getPackagesByManager(
    managerId
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Manager packages retrieved successfully",
    data: packages,
  });
};

// 5, Get Packages By Category
const getPackagesByCategory = async (
  req: Request<{ categoryId: string }>,
  res: Response
) => {
  const { categoryId } = req.params;

  const packages = await PackageService.getPackagesByCategory(
    categoryId
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Category packages retrieved successfully",
    data: packages,
  });
};

// 6, Create Package (managerId comes from the token, never from the body)
const createPackage = async (
  req: Request,
  res: Response
) => {
  const managerId = req.user.id;

  const packageData = await PackageService.createPackage(
    managerId,
    req.body,
    req.user
  );

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Package created successfully",
    data: packageData,
  });
};

// 7, Update Package (only the owning manager)
const updatePackage = async (
  req: Request<{ slug: string }>,
  res: Response
) => {
  const { slug } = req.params;
  const managerId = req.user.id;

  const packageData = await PackageService.updatePackage(
    slug,
    managerId,
    req.body,
    req.user
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Package updated successfully",
    data: packageData,
  });
};

// 8, Delete Package (soft delete: marks the package unavailable)
const deletePackage = async (
  req: Request<{ slug: string }>,
  res: Response
) => {
  const { slug } = req.params;
  const managerId = req.user.id;

  const result = await PackageService.deletePackage(
    slug,
    managerId,
    req.user
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Package marked as unavailable successfully",
    data: result,
  });
};

// 9, Get Packages With Pagination (?page=1&limit=10)
const getPackagesWithPagination = async (
  req: Request,
  res: Response
) => {
  const page = typeof req.query.page === "string" ? Number(req.query.page) : 1;
  const limit =
    typeof req.query.limit === "string" ? Number(req.query.limit) : 10;

  const result = await PackageService.getPackagesWithPagination(page, limit);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Packages retrieved successfully",
    data: result,
  });
};

// 10, Search Packages (?q=keyword)
const searchPackages = async (
  req: Request,
  res: Response
) => {
  const searchTerm = typeof req.query.q === "string" ? req.query.q : "";

  const packages = await PackageService.searchPackages(searchTerm);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Search results retrieved successfully",
    data: packages,
  });
};

// 11, Search Packages With Pagination (?q=keyword&page=1&limit=10)
const searchPackagesWithPagination = async (
  req: Request,
  res: Response
) => {
  const searchTerm = typeof req.query.q === "string" ? req.query.q : "";
  const page = typeof req.query.page === "string" ? Number(req.query.page) : 1;
  const limit =
    typeof req.query.limit === "string" ? Number(req.query.limit) : 10;

  const result = await PackageService.searchPackagesWithPagination(
    searchTerm,
    page,
    limit
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Search results retrieved successfully",
    data: result,
  });
};

// 12, Get Latest Packages
const getLatestPackages = async (
  req: Request,
  res: Response
) => {
  const packages = await PackageService.getLatestPackages();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Latest packages retrieved successfully",
    data: packages,
  });
};

// 13, Get Limited Packages (?limit=10)
const getLimitedPackages = async (
  req: Request,
  res: Response
) => {
  const limit =
    typeof req.query.limit === "string" ? Number(req.query.limit) : 10;

  const packages = await PackageService.getLimitedPackages(limit);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Packages retrieved successfully",
    data: packages,
  });
};

// 14, Get Package Statistics
const getPackageStatistics = async (
  req: Request,
  res: Response
) => {
  const statistics = await PackageService.getPackageStatistics();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Package statistics retrieved successfully",
    data: statistics,
  });
};

export const PackageController = {
  getAllPackages,
    getAvailablePackages,
      getPackageBySlug,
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
