import type { Request, Response } from "express";
import { PackageService } from "./package.service.js";
import  sendResponse  from "../../utils/sendResponse.js";

//1, Get All Packages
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
//2, Get Available Packages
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
//3, Get Package By ID
const getPackageById = async (
  req: Request<{ slug: string }>,
  res: Response
) => {
  const { slug} = req.params;

  const packageData = await PackageService.getPackageById(slug);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Package retrieved successfully",
    data: packageData,
  });
};
//4, Get Packages By Manager
const getPackagesByManager = async (
  req: Request,
  res: Response
) => {
  const managerId = (req as any).user.id;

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
//5, Get Packages By Category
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
// 6,Create Package
const createPackage = async (
  req: Request,
  res: Response
) => {
  const managerId = req.user.id;

  const packageData = await PackageService.createPackage(
    managerId,
    req.body
  );

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Package created successfully",
    data: packageData,
  });
};
//7, Update Package
const updatePackage = async (
  req: Request<{ slug: string }>,
  res: Response
) => {
  const { slug } = req.params;
  const managerId = req.user.id;

  const packageData = await PackageService.updatePackage(
   slug,
    managerId,
    req.body
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Package updated successfully",
    data: packageData,
  });
};
export const PackageController = {
  getAllPackages,
    getAvailablePackages,
      getPackageById,
       getPackagesByManager,
        getPackagesByCategory,
        createPackage,
          updatePackage,

};