
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import { ICategory } from "./category.interface.js";
import { ObjectId } from "mongodb";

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
// Search

const searchCategories = async (searchTerm: string) => {
  const collection = await getCategoryCollection();

  return collection
    .find({
      name: {
        $regex: searchTerm,
        $options: "i",
      },
    })
    .sort({ createdAt: -1 })
    .toArray();
};

// Pagination and // Search

const searchCategoriesWithPagination = async (
  searchTerm: string,
  page: number,
  limit: number
) => {
  const collection = await getCategoryCollection();

  const skip = (page - 1) * limit;

  // Search condition
  const filter = {
    name: {
      $regex: searchTerm,
      $options: "i",
    },
  };

  // Search result and total count
  const [categories, total] = await Promise.all([
    collection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),

    collection.countDocuments(filter),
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
// findCategoryById
const findCategoryById = async (id: string) => {
  const collection = await getCategoryCollection();

  return collection.findOne({ _id: new ObjectId(id) });
};
// -------------------------------------------------------------------------
const getCategoryStatistics = async () => {
  // Get the category collection from the database
  const collection = await getCategoryCollection();

  const result = await collection
    // aggregate(): processes documents and calculates results
    .aggregate([
      {
        // $group: combines documents into groups
        $group: {
          // null means put all documents into one group
          _id: null,

          // $sum: adds 1 for each document to count all categories
          totalCategories: {
            $sum: 1,
          },

          // $cond: works like if-else
          // If isActive is true, add 1, otherwise add 0
          activeCategories: {
            $sum: {
              $cond: ["$isActive", 1, 0],
            },
          },

          // If isActive is true, add 0, otherwise add 1
          inactiveCategories: {
            $sum: {
              $cond: ["$isActive", 0, 1],
            },
          },
        },
      },
    ])
    // toArray(): converts the result into an array
    .toArray();

  // result[0] is the first result
  // ??: if it is null or undefined, return the default values
  return (
    result[0] ?? {
      totalCategories: 0,
      activeCategories: 0,
      inactiveCategories: 0,
    }
  );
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
searchCategories,
searchCategoriesWithPagination,
getCategoryStatistics,
findCategoryById,
};

