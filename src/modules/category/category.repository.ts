
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import { ICategory } from "./category.interface.js";

const getCategoryCollection = async () => {
  const db = await connectDB();

  return db.collection<ICategory>(COLLECTIONS.CATEGORIES);
};
// All
const findAllCategories = async () => {
  const collection = await getCategoryCollection();

  return collection.find({}).toArray();
};
// Active
const findActiveCategories = async () => {
  const collection = await getCategoryCollection();

  return collection.find({ isActive: true }).toArray();
};
// Slug
const findCategoryBySlug = async (slug: string) => {
  const collection = await getCategoryCollection();

  return collection.findOne({ slug });
};
// Creat New Category Of Admin

const createCategory = async (payload: ICategory) => {
  const collection = await getCategoryCollection();

  return collection.insertOne(payload);
};


// Update
const updateCategory = async (slug: string, payload: Partial<ICategory>) => {
  const collection = await getCategoryCollection();
  const updatedData = { ...payload, updatedAt: new Date() };

  return collection.updateOne({ slug }, { $set: updatedData });
};
// Delete
const deleteCategory = async (slug: string) => {
  const collection = await getCategoryCollection();

  return collection.deleteOne({ slug });
};

// Count Categori

const countAllCategories = async () => {
  const collection = await getCategoryCollection();

  return collection.countDocuments({});
};

const countActiveCategories = async () => {
  const collection = await getCategoryCollection();

  return collection.countDocuments({ isActive: true });
};
// sort()limit()

const findLatestCategories = async () => {
  const collection = await getCategoryCollection();

  return collection
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
};

const findLimitedCategories = async (limit: number) => {
  const collection = await getCategoryCollection();

  return collection
    .find({})
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
};
// Pagination

const findCategoriesWithPagination = async (
  page: number,
  limit: number
) => {
  const collection = await getCategoryCollection();

  // how much document can be skipted
  const skip = (page - 1) * limit;

  // Data and total count both collect
  const [categories, total] = await Promise.all([
    collection
      .find({})
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),

    collection.countDocuments({}),
  ]);

  return {
    data: categories,

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};


export const CategoryRepository = {
  getCollection: getCategoryCollection,
   findAllCategories,
  findActiveCategories,
  findCategoryBySlug,
  createCategory,
   updateCategory,
    deleteCategory,
     countAllCategories,
  countActiveCategories,
  findLatestCategories,
  findLimitedCategories,
  findCategoriesWithPagination,
};

