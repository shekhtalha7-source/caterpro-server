import { ObjectId } from "mongodb";
import AppError from "../../errors/AppError.js";
import { ActivityService } from "../activity/activity.service.js";
import { MenuRepository } from "./menu.repository.js";
import type {
  IMenu,
  IMenuItem,
  UpdateMenuInput,
} from "./menu.interface.js";
import type { AuthUser } from "../../types/express.js";

// Strict whitelist of client-writable menu fields.
// _id, managerId, createdAt, and updatedAt are never client-writable.
const MENU_FIELDS = new Set(["name", "description", "items", "isActive"]);
const MENU_ITEM_FIELDS = new Set(["name", "description"]);

const MAX_MENU_NAME_LENGTH = 100;
const MAX_MENU_DESCRIPTION_LENGTH = 500;
const MAX_ITEM_NAME_LENGTH = 100;
const MAX_ITEM_DESCRIPTION_LENGTH = 250;

// Validate a single menu item: { name, description? }
const validateMenuItem = (item: unknown, index: number): IMenuItem => {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new AppError(400, `Menu item ${index + 1} must be an object`);
  }

  const raw = item as Record<string, unknown>;

  if (Object.keys(raw).some((key) => !MENU_ITEM_FIELDS.has(key))) {
    throw new AppError(400, `Menu item ${index + 1} has unsupported fields`);
  }

  if (typeof raw.name !== "string" || !raw.name.trim()) {
    throw new AppError(400, `Menu item ${index + 1} name is required`);
  }

  const name = raw.name.trim();

  if (name.length > MAX_ITEM_NAME_LENGTH) {
    throw new AppError(
      400,
      `Menu item ${index + 1} name must be ${MAX_ITEM_NAME_LENGTH} characters or fewer`
    );
  }

  const menuItem: IMenuItem = { name };

  if (Object.hasOwn(raw, "description") && raw.description !== undefined) {
    if (typeof raw.description !== "string") {
      throw new AppError(
        400,
        `Menu item ${index + 1} description must be a string`
      );
    }

    const description = raw.description.trim();

    if (description.length > MAX_ITEM_DESCRIPTION_LENGTH) {
      throw new AppError(
        400,
        `Menu item ${index + 1} description must be ${MAX_ITEM_DESCRIPTION_LENGTH} characters or fewer`
      );
    }

    if (description) {
      menuItem.description = description;
    }
  }

  return menuItem;
};

// Validate request body for create/update with strict field whitelisting
const validateMenuBody = (
  input: unknown,
  partial: boolean
): UpdateMenuInput => {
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

  if (fields.some((field) => !MENU_FIELDS.has(field))) {
    throw new AppError(
      400,
      "Only name, description, items, and isActive fields can be set"
    );
  }

  const out: UpdateMenuInput = {};

  if (Object.hasOwn(body, "name")) {
    if (typeof body.name !== "string" || !body.name.trim()) {
      throw new AppError(400, "Menu name is required");
    }

    const name = body.name.trim();

    if (name.length > MAX_MENU_NAME_LENGTH) {
      throw new AppError(
        400,
        `Menu name must be ${MAX_MENU_NAME_LENGTH} characters or fewer`
      );
    }

    out.name = name;
  }

  if (Object.hasOwn(body, "description")) {
    if (typeof body.description !== "string" || !body.description.trim()) {
      throw new AppError(400, "Menu description is required");
    }

    const description = body.description.trim();

    if (description.length > MAX_MENU_DESCRIPTION_LENGTH) {
      throw new AppError(
        400,
        `Menu description must be ${MAX_MENU_DESCRIPTION_LENGTH} characters or fewer`
      );
    }

    out.description = description;
  }

  if (Object.hasOwn(body, "items")) {
    if (!Array.isArray(body.items) || body.items.length === 0) {
      throw new AppError(400, "Menu must include at least one item");
    }

    out.items = body.items.map(validateMenuItem);
  }

  if (Object.hasOwn(body, "isActive")) {
    if (typeof body.isActive !== "boolean") {
      throw new AppError(400, "isActive must be a boolean");
    }

    out.isActive = body.isActive;
  }

  return out;
};

// Validate request body for PATCH /menus/:id/status
const validateStatusBody = (input: unknown): boolean => {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError(400, "Request body must be an object");
  }

  const body = input as Record<string, unknown>;
  const fields = Object.keys(body);

  if (fields.length === 0) {
    throw new AppError(400, "isActive field is required");
  }

  if (fields.some((field) => field !== "isActive")) {
    throw new AppError(400, "Only the isActive field can be updated");
  }

  if (typeof body.isActive !== "boolean") {
    throw new AppError(400, "isActive must be a boolean");
  }

  return body.isActive;
};

// 1. Create a menu (cateringManager only; managerId comes strictly from auth)
const createMenu = async (actor: AuthUser, payload: unknown) => {
  if (!ObjectId.isValid(actor.id)) {
    throw new AppError(400, "Invalid user ID");
  }

  const fields = validateMenuBody(payload, false);

  if (fields.name === undefined) {
    throw new AppError(400, "Menu name is required");
  }

  if (fields.description === undefined) {
    throw new AppError(400, "Menu description is required");
  }

  if (fields.items === undefined) {
    throw new AppError(400, "Menu must include at least one item");
  }

  const now = new Date();

  const menuData: IMenu = {
    managerId: new ObjectId(actor.id),
    name: fields.name,
    description: fields.description,
    items: fields.items,
    isActive: fields.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  };

  const result = await MenuRepository.createMenu(menuData);

  await ActivityService.logActivity({
    actorId: actor.id,
    actorRole: actor.role,
    action: "MENU_CREATED",
    entityType: "menu",
    entityId: result.insertedId,
    description: `Created menu ${menuData.name}`,
  });

  return { _id: result.insertedId, ...menuData };
};

// 2. Get logged-in manager's menus
const getMyMenus = async (actor: AuthUser) => {
  if (!ObjectId.isValid(actor.id)) {
    throw new AppError(400, "Invalid user ID");
  }

  return MenuRepository.findMenusByManager(actor.id);
};

// 3. Get a menu by ID (owning manager or admin)
const getMenuById = async (id: string, actor: AuthUser) => {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid menu ID");
  }

  const menu = await MenuRepository.findMenuById(id);

  if (!menu) {
    throw new AppError(404, "Menu not found");
  }

  if (actor.role !== "admin" && menu.managerId.toString() !== actor.id) {
    throw new AppError(403, "You are not allowed to view this menu");
  }

  return menu;
};

// 4. Update a menu (owning manager or admin; ownership enforced in DB filter)
const updateMenu = async (
  id: string,
  actor: AuthUser,
  payload: unknown
) => {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid menu ID");
  }

  if (!ObjectId.isValid(actor.id)) {
    throw new AppError(400, "Invalid user ID");
  }

  const fields = validateMenuBody(payload, true);
  const managerFilter = actor.role === "admin" ? undefined : actor.id;

  const updatedMenu = await MenuRepository.updateMenuById(
    id,
    fields,
    managerFilter
  );

  if (!updatedMenu) {
    const existing = await MenuRepository.findMenuById(id);

    if (!existing) {
      throw new AppError(404, "Menu not found");
    }

    throw new AppError(403, "You cannot update another manager's menu");
  }

  if (updatedMenu._id) {
    await ActivityService.logActivity({
      actorId: actor.id,
      actorRole: actor.role,
      action: "MENU_UPDATED",
      entityType: "menu",
      entityId: updatedMenu._id,
      description: `Updated menu ${updatedMenu.name}`,
    });
  }

  return updatedMenu;
};

// 5. Activate / deactivate a menu (owning manager or admin)
const updateMenuStatus = async (
  id: string,
  actor: AuthUser,
  payload: unknown
) => {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid menu ID");
  }

  if (!ObjectId.isValid(actor.id)) {
    throw new AppError(400, "Invalid user ID");
  }

  const isActive = validateStatusBody(payload);

  const existing = await MenuRepository.findMenuById(id);

  if (!existing) {
    throw new AppError(404, "Menu not found");
  }

  if (actor.role !== "admin" && existing.managerId.toString() !== actor.id) {
    throw new AppError(403, "You cannot update another manager's menu");
  }

  const managerFilter = actor.role === "admin" ? undefined : actor.id;

  const updatedMenu = await MenuRepository.updateMenuById(
    id,
    { isActive },
    managerFilter
  );

  if (!updatedMenu) {
    throw new AppError(404, "Menu not found");
  }

  if (existing.isActive !== isActive && updatedMenu._id) {
    await ActivityService.logActivity({
      actorId: actor.id,
      actorRole: actor.role,
      action: isActive ? "MENU_ACTIVATED" : "MENU_DEACTIVATED",
      entityType: "menu",
      entityId: updatedMenu._id,
      description: `${isActive ? "Activated" : "Deactivated"} menu ${updatedMenu.name}`,
    });
  }

  return updatedMenu;
};

// 6. Delete a menu (owning manager or admin; atomic ownership-filtered delete)
const deleteMenu = async (id: string, actor: AuthUser) => {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid menu ID");
  }

  if (!ObjectId.isValid(actor.id)) {
    throw new AppError(400, "Invalid user ID");
  }

  const managerFilter = actor.role === "admin" ? undefined : actor.id;

  const deletedMenu = await MenuRepository.deleteMenuById(id, managerFilter);

  if (!deletedMenu) {
    const existing = await MenuRepository.findMenuById(id);

    if (!existing) {
      throw new AppError(404, "Menu not found");
    }

    throw new AppError(403, "You cannot delete another manager's menu");
  }

  if (deletedMenu._id) {
    await ActivityService.logActivity({
      actorId: actor.id,
      actorRole: actor.role,
      action: "MENU_DELETED",
      entityType: "menu",
      entityId: deletedMenu._id,
      description: `Deleted menu ${deletedMenu.name}`,
    });
  }

  return deletedMenu;
};

export const MenuService = {
  createMenu,
  getMyMenus,
  getMenuById,
  updateMenu,
  updateMenuStatus,
  deleteMenu,
};
