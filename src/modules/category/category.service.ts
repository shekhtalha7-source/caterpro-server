
import  AppError  from "../../errors/AppError.js";
import { MongoServerError } from "mongodb";
import { CategoryRepository } from "./category.repository.js";
import { ActivityService } from "../activity/activity.service.js";
import type { ICategory } from "./category.interface.js";
import type { AuthUser } from "../../types/express.js";

// Fields a client may write on a category - mirrors ICategory.
// _id, createdAt and updatedAt are never client-writable. Unknown fields
// reject the WHOLE request (same strict-whitelist decision as
// PATCH /api/auth/me) - nothing is silently ignored.
const CATEGORY_FIELDS = ["name", "slug", "description", "isActive"];

// Validate the request body and build an explicit, safe field object.
// `partial` = true for updates (any subset, but at least one field).
const validateCategoryBody = (
  input: unknown,
  partial: boolean
): Partial<ICategory> => {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError(400, "Request body must be an object");
  }

  const body = input as Record<string, unknown>;
  const fields = Object.keys(body);

  if (fields.length === 0) {
    throw new AppError(
      400,
      partial ? "No update fields provided" : "No fields provided"
    );
  }

  if (fields.some((field) => !CATEGORY_FIELDS.includes(field))) {
    throw new AppError(
      400,
      "Only name, slug, description and isActive can be set"
    );
  }

  const out: Partial<ICategory> = {};

  if (body.name !== undefined) {
    if (typeof body.name !== "string" || !body.name.trim()) {
      throw new AppError(400, "Category name is required");
    }

    if (body.name.trim().length > 100) {
      throw new AppError(400, "Name must be 100 characters or fewer");
    }

    out.name = body.name.trim();
  }

  if (body.slug !== undefined) {
    if (typeof body.slug !== "string" || !body.slug.trim()) {
      throw new AppError(400, "Category slug is required");
    }

    out.slug = body.slug.trim();
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string" || !body.description.trim()) {
      throw new AppError(400, "Category description is required");
    }

    out.description = body.description.trim();
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      throw new AppError(400, "isActive must be a boolean");
    }

    out.isActive = body.isActive;
  }

  return out;
};

// Map a unique-index race (duplicate slug) to the same 409 the
// pre-check returns, instead of an unhandled 500
const rethrowDuplicateSlug = (error: unknown, message: string): never => {
  if (error instanceof MongoServerError && error.code === 11000) {
    throw new AppError(409, message);
  }

  throw error;
};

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

const createCategory = async (payload: unknown, actor?: AuthUser) => {
  const fields = validateCategoryBody(payload, false);

  // ICategory requires all four fields on create - nothing is guessed
  if (fields.name === undefined) {
    throw new AppError(400, "Category name is required");
  }

  if (fields.slug === undefined) {
    throw new AppError(400, "Category slug is required");
  }

  if (fields.description === undefined) {
    throw new AppError(400, "Category description is required");
  }

  if (fields.isActive === undefined) {
    throw new AppError(400, "isActive must be a boolean");
  }

  const existingCategory =
    await CategoryRepository.findCategoryBySlug(fields.slug);

  if (existingCategory) {
    throw new AppError(409, "Category already exists");
  }

  const now = new Date();

  // Explicit construction: only whitelisted, validated fields are stored
  const categoryData: ICategory = {
    name: fields.name,
    slug: fields.slug,
    description: fields.description,
    isActive: fields.isActive,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const result = await CategoryRepository.createCategory(categoryData);

    if (actor) {
      await ActivityService.logActivity({
        actorId: actor.id,
        actorRole: actor.role,
        action: "CATEGORY_CREATED",
        entityType: "category",
        entityId: result.insertedId,
        description: `Created category ${categoryData.name}`,
      });
    }

    return result;
  } catch (error) {
    // Unique slug index race: same slug created at the same moment
    return rethrowDuplicateSlug(error, "Category already exists");
  }
};

const updateCategory = async (
  slug: string,
  payload: unknown,
  actor?: AuthUser
) => {
  const fields = validateCategoryBody(payload, true);

  const existingCategory =
    await CategoryRepository.findCategoryBySlug(slug);

  if (!existingCategory) {
    throw new AppError(404, "Category not found");
  }

  if (fields.slug && fields.slug !== slug) {
    const duplicateCategory =
      await CategoryRepository.findCategoryBySlug(fields.slug);

    if (duplicateCategory) {
      throw new AppError(409, "Category slug already exists");
    }
  }

  try {
    const result = await CategoryRepository.updateCategory(slug, fields);

    if (actor && result.matchedCount > 0 && existingCategory._id) {
      const updatedName = fields.name ?? existingCategory.name;

      await ActivityService.logActivity({
        actorId: actor.id,
        actorRole: actor.role,
        action: "CATEGORY_UPDATED",
        entityType: "category",
        entityId: existingCategory._id,
        description: `Updated category ${updatedName}`,
      });
    }

    return result;
  } catch (error) {
    // Unique slug index race on rename
    return rethrowDuplicateSlug(error, "Category slug already exists");
  }
};

const deleteCategory = async (slug: string, actor?: AuthUser) => {
  const existingCategory =
    await CategoryRepository.findCategoryBySlug(slug);

  if (!existingCategory) {
    throw new AppError(404, "Category not found");
  }

  const result = await CategoryRepository.deleteCategory(slug);

  if (actor && result.deletedCount > 0 && existingCategory._id) {
    await ActivityService.logActivity({
      actorId: actor.id,
      actorRole: actor.role,
      action: "CATEGORY_DELETED",
      entityType: "category",
      entityId: existingCategory._id,
      description: `Deleted category ${existingCategory.name}`,
    });
  }

  return result;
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
