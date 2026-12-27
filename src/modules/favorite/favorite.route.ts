import { Router } from "express";
import { FavoriteController } from "./favorite.controller.js";

// Authentication
import authenticate from "../../middlewares/authenticate.js";

// Authorization
import authorize from "../../middlewares/authorize.js";

const router = Router();

// All Favorite Routes require Customer Authentication
router.use(authenticate);
router.use(authorize("customer"));

// Add Favorite
router.post("/:packageId", FavoriteController.addFavorite);

// Get My Favorites
router.get("/", FavoriteController.getMyFavorites);

// Remove Favorite
router.delete("/:packageId", FavoriteController.removeFavorite);

export default router;