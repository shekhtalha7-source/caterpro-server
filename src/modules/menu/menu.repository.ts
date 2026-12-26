import { ObjectId, type Filter } from "mongodb";
import { getMenuCollection } from "./menu.model.js";
import type { IMenu } from "./menu.interface.js";

// Create a new menu
const createMenu = async (payload: IMenu) => {
  const collection = await getMenuCollection();

  return collection.insertOne(payload);
};

// Find all menus owned by a manager (newest first)
const findMenusByManager = async (managerId: string) => {
  const collection = await getMenuCollection();

  return collection
    .find({ managerId: new ObjectId(managerId) })
    .sort({ createdAt: -1 })
    .toArray();
};

// Find a single menu by ID
const findMenuById = async (id: string) => {
  const collection = await getMenuCollection();

  return collection.findOne({ _id: new ObjectId(id) });
};

// Update a menu atomically, optionally filtered by owning managerId
const updateMenuById = async (
  id: string,
  payload: Partial<IMenu>,
  managerId?: string
) => {
  const collection = await getMenuCollection();

  const filter: Filter<IMenu> = { _id: new ObjectId(id) };

  if (managerId) {
    filter.managerId = new ObjectId(managerId);
  }

  return collection.findOneAndUpdate(
    filter,
    { $set: { ...payload, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};

// Delete a menu atomically, optionally filtered by owning managerId
const deleteMenuById = async (id: string, managerId?: string) => {
  const collection = await getMenuCollection();

  const filter: Filter<IMenu> = { _id: new ObjectId(id) };

  if (managerId) {
    filter.managerId = new ObjectId(managerId);
  }

  return collection.findOneAndDelete(filter);
};

export const MenuRepository = {
  getCollection: getMenuCollection,
  createMenu,
  findMenusByManager,
  findMenuById,
  updateMenuById,
  deleteMenuById,
};
