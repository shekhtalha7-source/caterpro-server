
import  AppError  from "../../errors/AppError.js";
import { CategoryRepository } from "./category.repository.js";
import type { ICategory } from "./category.interface.js";

const getAllCategories = async () => {
  const categories =
    await CategoryRepository.findAllCategories();

  return categories;
};

const getActiveCategories = async () => {
  const categories =
    await CategoryRepository.findActiveCategories();

  return categories;
};

const getCategoryBySlug = async (slug: string) => {
  const category =
    await CategoryRepository.findCategoryBySlug(slug);

  if (!category) {
    throw new AppError(404, "Category not found");
  }

  return category;
};

const createCategory = async (
  payload: Omit<ICategory, "_id" | "createdAt" | "updatedAt">
) => {
  const existingCategory =
    await CategoryRepository.findCategoryBySlug(payload.slug);

  if (existingCategory) {
    throw new AppError(409, "Category already exists");
  }

  const categoryData: ICategory = {
    ...payload,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  return CategoryRepository.createCategory(categoryData);
};

const updateCategory = async (
  slug: string,
  payload: Partial<
    Omit<ICategory, "_id" | "createdAt" | "updatedAt">
  >
) => {
  const existingCategory =
    await CategoryRepository.findCategoryBySlug(slug);

  if (!existingCategory) {
    throw new AppError(404, "Category not found");
  }

  if (payload.slug && payload.slug !== slug) {
    const duplicateCategory =
      await CategoryRepository.findCategoryBySlug(payload.slug);

    if (duplicateCategory) {
      throw new AppError(409, "Category slug already exists");
    }
  }

  return CategoryRepository.updateCategory(slug, payload);
};

const deleteCategory = async (slug: string) => {
  const existingCategory =
    await CategoryRepository.findCategoryBySlug(slug);

  if (!existingCategory) {
    throw new AppError(404, "Category not found");
  }

  return CategoryRepository.deleteCategory(slug);
};

const getCategoryStatistics = async () => {
  const statistics =
    await CategoryRepository.getCategoryStatistics();

  return statistics;
};

export const CategoryService = {
  getAllCategories,
  getActiveCategories,
  getCategoryBySlug,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryStatistics,
};
