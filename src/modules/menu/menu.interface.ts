import type { ObjectId } from "mongodb";

// Individual food item inside a menu
export interface IMenuItem {
  name: string;
  description?: string;
}

// Menu document stored in the "menus" collection
export interface IMenu {
  _id?: ObjectId;
  managerId: ObjectId;
  name: string;
  description: string;
  items: IMenuItem[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Validated client input when creating a menu
export interface CreateMenuInput {
  name: string;
  description: string;
  items: IMenuItem[];
  isActive?: boolean;
}

// Validated client input when updating a menu
export interface UpdateMenuInput {
  name?: string;
  description?: string;
  items?: IMenuItem[];
  isActive?: boolean;
}

// Validated client input when toggling menu status
export interface UpdateMenuStatusInput {
  isActive: boolean;
}
