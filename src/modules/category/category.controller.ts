
import type { Request, Response } from "express";
import { CategoryService } from "./category.service.js";
import  sendResponse  from "../../utils/sendResponse.js";
import { stringify } from "node:querystring";

const getAllCategories = async (
  req: Request,
  res: Response
) => {
  const categories =
    await CategoryService.getAllCategories();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Categories retrieved successfully",
    data: categories,
  });
};

const getActiveCategories = async (
  req: Request,
  res: Response
) => {
  const categories =
    await CategoryService.getActiveCategories();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Active categories retrieved successfully",
    data: categories,
  });
};

const getCategoryBySlug = async (
  req: Request<{ slug: string }>,
  res: Response
) => {
  const { slug } = req.params;

  const category =
    await CategoryService.getCategoryBySlug(slug);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Category retrieved successfully",
    data: category,
  });
};


const createCategory = async (
  req: Request,
  res: Response
) => {
  const category =
    await CategoryService.createCategory(req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Category created successfully",
    data: category,
  });
};


const updateCategory = async (
  req: Request<{ slug: string }>,
  res: Response
) => {
  const { slug } = req.params;

  const category = await CategoryService.updateCategory(
    slug,
    req.body
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Category updated successfully",
    data: category,
  });
};


const deleteCategory = async (
  req: Request<{ slug: string }>,
  res: Response
) => {
  const { slug } = req.params;

  const result =
    await CategoryService.deleteCategory(slug);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Category deleted successfully",
    data: result,
  });
};


const getCategoryStatistics = async (
  req: Request,
  res: Response
) => {
  const statistics =
    await CategoryService.getCategoryStatistics();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Category statistics retrieved successfully",
    data: statistics,
  });
};



export const CategoryController = {
  getAllCategories,
  getActiveCategories,
  getCategoryBySlug,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryStatistics,
};
