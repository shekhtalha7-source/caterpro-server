import { MongoServerError, ObjectId } from "mongodb";
import { PackageRepository } from "./package.repository.js";
import AppError from "../../errors/AppError.js";
import { IPackage, IMenuItem, UpdatePackageInput } from "./package.interface.js";
import { CategoryRepository } from "../category/category.repository.js";
import { ActivityService } from "../activity/activity.service.js";
import type { AuthUser } from "../../types/express.js";

// Fields a client may write on a package - mirrors UpdatePackageInput.
// _id, managerId and timestamps are never client-writable. Unknown fields
// reject the WHOLE request (same strict-whitelist decision as
// PATCH /api/auth/me) - nothing is silently ignored.
const PACKAGE_FIELDS = [
  "name",
  "slug",
  "description",
  "categoryId",
  "pricePerPerson",
  "menuItems",
  "isAvailable",
];

// Explicit shape of the validated client payload (categoryId stays a
// string until it is converted to a real ObjectId for storage)
type PackageBody = {
  name?: string;
  slug?: string;
  description?: string;
  categoryId?: string;
  pricePerPerson?: number;
  menuItems?: IMenuItem[];
  isAvailable?: boolean;
};

// One menu item: { name, description? } and nothing else
const validateMenuItem = (item: unknown, index: number): IMenuItem => {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new AppError(400, `Menu item ${index + 1} must be an object`);
  }

  const raw = item as Record<string, unknown>;

  if (
    Object.keys(raw).some((key) => key !== "name" && key !== "description")
  ) {
    throw new AppError(400, `Menu item ${index + 1} has unsupported fields`);
  }

  if (typeof raw.name !== "string" || !raw.name.trim()) {
    throw new AppError(400, `Menu item ${index + 1} name is required`);
  }

  const menuItem: IMenuItem = { name: raw.name.trim() };

  if (raw.description !== undefined) {
    if (typeof raw.description !== "string") {
      throw new AppError(
        400,
        `Menu item ${index + 1} description must be a string`
      );
    }

    if (raw.description.trim()) {
      menuItem.description = raw.description.trim();
    }
  }

  return menuItem;
};

// Validate the request body and build an explicit, safe field object.
// `partial` = true for updates (any subset, but at least one field).
const validatePackageBody = (
  input: unknown,
  partial: boolean
): PackageBody => {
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

  if (fields.some((field) => !PACKAGE_FIELDS.includes(field))) {
    throw new AppError(
      400,
      "Only name, slug, description, categoryId, pricePerPerson, menuItems and isAvailable can be set"
    );
  }

  const out: PackageBody = {};

  if (body.name !== undefined) {
    if (typeof body.name !== "string" || !body.name.trim()) {
      throw new AppError(400, "Package name is required");
    }

    out.name = body.name.trim();
  }

  if (body.slug !== undefined) {
    if (typeof body.slug !== "string" || !body.slug.trim()) {
      throw new AppError(400, "Package slug is required");
    }

    // Trimmed + lowercased: every read path (getPackageBySlug, the
    // booking slug lookup) normalizes the same way, so a stored slug
    // always matches what the routes look up
    out.slug = body.slug.trim().toLowerCase();
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string" || !body.description.trim()) {
      throw new AppError(400, "Package description is required");
    }

    out.description = body.description.trim();
  }

  if (body.categoryId !== undefined) {
    if (
      typeof body.categoryId !== "string" ||
      !ObjectId.isValid(body.categoryId)
    ) {
      throw new AppError(400, "Invalid category ID");
    }

    out.categoryId = body.categoryId;
  }

  if (body.pricePerPerson !== undefined) {
    // The price feeds totalAmount and the gateway amount - it must be a
    // real, positive amount (0 / negative / NaN would break the
    // completed-only payment rule)
    if (
      typeof body.pricePerPerson !== "number" ||
      !Number.isFinite(body.pricePerPerson) ||
      body.pricePerPerson <= 0
    ) {
      throw new AppError(400, "Price per person must be a positive number");
    }

    out.pricePerPerson = body.pricePerPerson;
  }

  if (body.menuItems !== undefined) {
    if (!Array.isArray(body.menuItems)) {
      throw new AppError(400, "Menu items must be an array");
    }

    out.menuItems = body.menuItems.map(validateMenuItem);
  }

  if (body.isAvailable !== undefined) {
    if (typeof body.isAvailable !== "boolean") {
      throw new AppError(400, "isAvailable must be a boolean");
    }

    out.isAvailable = body.isAvailable;
  }

  return out;
};

// Build the explicit $set payload from validated fields only
const toPackageUpdates = (fields: PackageBody): Partial<IPackage> => {
  const updates: Partial<IPackage> = {};

  if (fields.name !== undefined) updates.name = fields.name;
  if (fields.slug !== undefined) updates.slug = fields.slug;
  if (fields.description !== undefined) updates.description = fields.description;
  if (fields.categoryId !== undefined) {
    updates.categoryId = new ObjectId(fields.categoryId);
  }
  if (fields.pricePerPerson !== undefined) {
    updates.pricePerPerson = fields.pricePerPerson;
  }
  if (fields.menuItems !== undefined) updates.menuItems = fields.menuItems;
  if (fields.isAvailable !== undefined) updates.isAvailable = fields.isAvailable;

  return updates;
};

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
//3b, Get Package By Slug
const getPackageBySlug = async (slug: string) => {
  const normalizedSlug = slug.trim().toLowerCase();

  if (!normalizedSlug) {
    throw new AppError(400, "Invalid package slug");
  }

  // Find package by slug
  const packageData =
    await PackageRepository.findPackageBySlug(normalizedSlug);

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
const createPackage = async (
  managerId: string,
  payload: unknown,
  actor?: AuthUser
) => {
  const fields = validatePackageBody(payload, false);

  // UpdatePackageInput requires every field on create - nothing is guessed
  if (fields.name === undefined) {
    throw new AppError(400, "Package name is required");
  }

  if (fields.slug === undefined) {
    throw new AppError(400, "Package slug is required");
  }

  if (fields.description === undefined) {
    throw new AppError(400, "Package description is required");
  }

  if (fields.categoryId === undefined) {
    throw new AppError(400, "Invalid category ID");
  }

  if (fields.pricePerPerson === undefined) {
    throw new AppError(400, "Price per person must be a positive number");
  }

  if (fields.menuItems === undefined) {
    throw new AppError(400, "Menu items must be an array");
  }

  if (fields.isAvailable === undefined) {
    throw new AppError(400, "isAvailable must be a boolean");
  }

  // Check category exists and is active (categoryId already validated)
  const category =
    await CategoryRepository.findCategoryById(fields.categoryId);

  if (!category) throw new AppError(404, "Category not found");
  if (!category.isActive) throw new AppError(400, "This category is currently inactive");

  // The slug identifies the package on every read/update/delete path -
  // reject duplicates up front
  const existingBySlug = await PackageRepository.findPackageBySlug(
    fields.slug
  );

  if (existingBySlug) {
    throw new AppError(409, "Package already exists");
  }

  // Prepare and save package
  const now = new Date();

  // Explicit construction: only whitelisted, validated fields are stored.
  // categoryId is stored as a REAL ObjectId - repository lookups build
  // ObjectId values, so a raw JSON string would silently never match.
  const packageData: IPackage = {
    name: fields.name,
    slug: fields.slug,
    description: fields.description,
    categoryId: new ObjectId(fields.categoryId),
    managerId,
    pricePerPerson: fields.pricePerPerson,
    menuItems: fields.menuItems,
    isAvailable: fields.isAvailable,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const result = await PackageRepository.createPackage(packageData);

    if (actor) {
      await ActivityService.logActivity({
        actorId: actor.id,
        actorRole: actor.role,
        action: "PACKAGE_CREATED",
        entityType: "package",
        entityId: result.insertedId,
        description: `Created package ${packageData.name}`,
      });
    }

    return result;
  } catch (error) {
    // Unique index race (if enabled) / concurrent duplicate creation
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new AppError(409, "Package already exists");
    }

    throw error;
  }
};
// 7,Update Package
// Update Package
const updatePackage = async (
  slug: string,
  managerId: string,
  payload: unknown,
  actor?: AuthUser
) => {
  const normalizedSlug = slug.trim().toLowerCase();

  if (!normalizedSlug) {
    throw new AppError(400, "Invalid package slug");
  }

  const fields = validatePackageBody(payload, true);

  // Check package exists (packages are identified by slug)
  const existingPackage =
    await PackageRepository.findPackageBySlug(normalizedSlug);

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
  if (fields.categoryId !== undefined) {
    const category =
      await CategoryRepository.findCategoryById(fields.categoryId);

    if (!category) {
      throw new AppError(404, "Category not found");
    }

    if (!category.isActive) {
      throw new AppError(400, "Category is inactive");
    }
  }

  // A slug rename must not collide with another package
  if (fields.slug !== undefined && fields.slug !== normalizedSlug) {
    const duplicatePackage =
      await PackageRepository.findPackageBySlug(fields.slug);

    if (duplicatePackage) {
      throw new AppError(409, "Package slug already exists");
    }
  }

  // Update package (repository adds updatedAt; payload is whitelisted)
  const updatedPackage =
    await PackageRepository.updatePackageBySlug(
      normalizedSlug,
      toPackageUpdates(fields)
    );

  if (actor && updatedPackage?._id) {
    await ActivityService.logActivity({
      actorId: actor.id,
      actorRole: actor.role,
      action: "PACKAGE_UPDATED",
      entityType: "package",
      entityId: updatedPackage._id,
      description: `Updated package ${updatedPackage.name}`,
    });
  }

  return updatedPackage;
};
//8, Delete Package (Soft Delete)
const deletePackage = async (
  slug: string,
  managerId: string,
  actor?: AuthUser
) => {
  const normalizedSlug = slug.trim().toLowerCase();

  if (!normalizedSlug) {
    throw new AppError(400, "Invalid package slug");
  }

  // Find Existing Package (by slug)
  const existingPackage =
    await PackageRepository.findPackageBySlug(normalizedSlug);

  if (!existingPackage) {
    throw new AppError(404, "Package not found");
  }

  // Check Package Ownership
  if (existingPackage.managerId !== managerId) {
    throw new AppError(403, "You cannot delete another manager's package");
  }

  // Make Package Unavailable
  const result = await PackageRepository.updatePackageBySlug(
    normalizedSlug,
    {
      isAvailable: false,
    }
  );

  if (!result) {
    throw new AppError(404, "Package not found");
  }

  if (actor && result._id) {
    await ActivityService.logActivity({
      actorId: actor.id,
      actorRole: actor.role,
      action: "PACKAGE_DELETED",
      entityType: "package",
      entityId: result._id,
      description: `Marked package ${result.name} as unavailable`,
    });
  }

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