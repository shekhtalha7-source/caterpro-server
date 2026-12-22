import type { ObjectId } from "mongodb";

// Individual menu item
export interface IMenuItem {
  name: string;
  description?: string;
}

// Complete package structure
export interface IPackage {
  _id?: ObjectId;
  name: string;
  slug: string;
  description: string;

  categoryId: ObjectId;
  managerId: string;

  pricePerPerson: number;

  menuItems: IMenuItem[];

  isAvailable: boolean;

  createdAt: Date;
  updatedAt: Date;
}

// Data needed to create a package
export type UpdatePackageInput = Omit<
  IPackage,
  "_id" | "managerId" | "createdAt" | "updatedAt"
>;