import { Router } from "express";
import {
  registerUser,
  loginUser,
  changePassword,
  getUser,
  updateMyUser,
  getAllUsers,
  getUserById,
  updateUserRole,
  deleteUser,
  RefreshAccessToken,
  logoutUser,
} from "../controllers/auth.controller.js";
import { authmiddleware } from "../middleware/auth.authentication.middleware.js";
import { authorizationmiddleware } from "../middleware/auth.authorization.middlewire.js";
import { rateLimit } from "../middleware/rateLimit.js";
export const router = Router();
const credentialLimit = rateLimit(40, 15 * 60 * 1000);
const refreshLimit = rateLimit(120, 60 * 1000);

router.post("/auth/register", credentialLimit, registerUser);
router.post("/auth/login", credentialLimit, loginUser);
router.get("/auth/me", authmiddleware, getUser);
router.get("/users/me", authmiddleware, getUser);
router.post("/auth/refresh", refreshLimit, RefreshAccessToken);
router.post("/auth/logout", logoutUser);
router.patch("/users/me/password", authmiddleware, credentialLimit, changePassword);
router.patch("/users/me", authmiddleware, updateMyUser);

router.get(
  "/users",
  authmiddleware,
  authorizationmiddleware("super_admin"),
  getAllUsers,
);

router.get(
  "/users/:id",
  authmiddleware,
  authorizationmiddleware("super_admin"),
  getUserById,
);

router.patch(
  "/users/:id/role",
  authmiddleware,
  authorizationmiddleware("super_admin"),
  updateUserRole,
);

router.delete(
  "/users/:id",
  authmiddleware,
  authorizationmiddleware("super_admin"),
  deleteUser,
);
