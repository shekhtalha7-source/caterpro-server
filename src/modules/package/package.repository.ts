
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import type { IPackage } from "./package.interface.js";
import { ObjectId } from "mongodb";
// Escape Special Regex Characters
const escapeRegex = (value: string) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const getPackageCollection = async () => {
  const db = await connectDB();

  return db.collection<IPackage>(COLLECTIONS.PACKAGES);
};
// Find All Packages

const findAllPackages = async () => {
  const collection = await getPackageCollection();

  return collection.find({}).toArray();
};
// Find Available Packages

const findAvailablePackages = async () => {
  const collection = await getPackageCollection();

  return collection.find({ isAvailable: true }).toArray();
};
// Find Package By ID
const findPackageById = async (slug: string) => {
  const collection = await getPackageCollection();

  return collection.findOne({
    _id: new ObjectId( slug ),
  });
};
// Find Package By Slug
const findPackageBySlug = async (slug: string) => {
  const collection = await getPackageCollection();

  return collection.findOne({
    slug,
  });
};
// Create Package

const createPackage = async (payload: IPackage) => {
  const collection = await getPackageCollection();

  return collection.insertOne(payload);
};
// Update Package

const updatePackage = async (
  id: string,
  payload: Partial<IPackage>
) => {
  const collection = await getPackageCollection();

  return collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        ...payload,
        updatedAt: new Date(),
      },
    }
  );
};
// Delete Package

const deletePackage = async (id: string) => {
  const collection = await getPackageCollection();

  return collection.deleteOne({
    _id: new ObjectId(id),
  });
};
// Find Packages By Manager

const findPackagesByManager = async (managerId: string) => {
  const collection = await getPackageCollection();

  return collection
    .find({ managerId })
    .sort({ createdAt: -1 })
    .toArray();
};
// Find Packages By Category
const findPackagesByCategory = async (categoryId: string) => {
  const collection = await getPackageCollection();

  return collection
    .find({ categoryId: new ObjectId(categoryId) })
    .sort({ createdAt: -1 })
    .toArray();
};
// Count All Packages

const countAllPackages = async () => {
  const collection = await getPackageCollection();

  return collection.countDocuments({});
};
// Count Available Packages

const countAvailablePackages = async () => {
  const collection = await getPackageCollection();

  return collection.countDocuments({ isAvailable: true, });
};
// Find Latest Packages

const findLatestPackages = async () => {
  const collection = await getPackageCollection();

  return collection
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
};
// Find Limited Packages

const findLimitedPackages = async (limit: number) => {
  const collection = await getPackageCollection();

  return collection
    .find({})
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
};
// Find Packages With Pagination
const findPackagesWithPagination = async (page: number, limit: number) => {
  const collection = await getPackageCollection();
  const skip = (page - 1) * limit;

  const [packages, total] = await Promise.all([
    collection
      .find({})
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    collection.countDocuments({}),
  ]);

  return {
    data: packages,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};
// Search Packages
const searchPackages = async (searchTerm: string) => {
  const collection = await getPackageCollection();

  const safeSearchTerm = escapeRegex(searchTerm.trim());

  return collection
    .find({
      name: {
        $regex: safeSearchTerm,
        $options: "i",
      },
    })
    .sort({ createdAt: -1 })
    .toArray();
};
// Search Packages With Pagination

const searchPackagesWithPagination = async (
  searchTerm: string,
  page: number,
  limit: number
) => {
  const collection = await getPackageCollection();

  const skip = (page - 1) * limit;

  const filter = {
    name: {
      $regex: escapeRegex(searchTerm),
      $options: "i",
    },
  };

  const [packages, total] = await Promise.all([
    collection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),

    collection.countDocuments(filter),
  ]);

  return {
    data: packages,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};
// Get Package Statistics (Aggregation)

const getPackageStatistics = async () => {
  const collection = await getPackageCollection();

  const result = await collection
    .aggregate([
      {
        $group: {
          _id: null,

          totalPackages: {
            $sum: 1,
          },

          availablePackages: {
            $sum: {
              $cond: ["$isAvailable", 1, 0],
            },
          },

          unavailablePackages: {
            $sum: {
              $cond: ["$isAvailable", 0, 1],
            },
          },
        },
      },
    ])
    .toArray();

  return (
    result[0] ?? {
      totalPackages: 0,
      availablePackages: 0,
      unavailablePackages: 0,
    }
  );
};
// Update Package By ID
const updatePackageById = async (id: string, payload: Partial<IPackage>) => {
  const collection = await getPackageCollection();

  return collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...payload, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};
// Update Package By Slug
const updatePackageBySlug = async (
  slug: string,
  payload: Partial<IPackage>
) => {
  const collection = await getPackageCollection();

  return collection.findOneAndUpdate(
    { slug },
    { $set: { ...payload, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};
// Count Packages By Category
const countPackagesByCategory = async (categoryId: string) => {
  const collection = await getPackageCollection();

  return collection.countDocuments({
    categoryId: new ObjectId(categoryId),
  });
};
export const PackageRepository = {
  getCollection: getPackageCollection,
  findAllPackages,
  findAvailablePackages,
  findPackageById,
  findPackageBySlug,
  createPackage,
    updatePackage,
    deletePackage,
    findPackagesByManager,
    findPackagesByCategory,
     countAllPackages,
  countAvailablePackages,
  findLatestPackages,
  findLimitedPackages,
  findPackagesWithPagination,
   searchPackages,
   searchPackagesWithPagination,
     getPackageStatistics,
      updatePackageById,
      updatePackageBySlug,
      countPackagesByCategory,
};
