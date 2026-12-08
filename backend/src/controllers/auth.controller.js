import {
  RegisterUser,
  LoginUser,
  GetUser,
  UpdateMyUser,
  ChangePassword,
  GetAllUsers,
  GetUserById,
  UpdateUserRole,
  DeleteUser,
  refreshAccessToken,
  LogoutUser,
} from "../services/auth.service.js";
import { cookieOptions } from "../config/environment.js";
export const registerUser = async (req, res) => {
  const data = await RegisterUser(req.body);
  res.status(201).json({ _id: data._id, name: data.name, email: data.email, role: data.role });
};
export const loginUser = async (req, res) => {
  const data = await LoginUser(req.body);
  if (data) {
    res.cookie("refreshToken", data.refreshToken, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.status(200).json({ user: data.user, token: data.token });
  } else {
    res.status(401).json({
      message: "Invalid email or password",
    });
  }
};
export const getUser = async (req, res) => {
  const user = await GetUser(req.user.userId);
  res.status(200).json(user);
};
export const updateMyUser = async (req, res) => {
  try {
    const user = await UpdateMyUser(req.user.userId, req.body);

    res.status(200).json(user);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "Email already in use" });
    res.status(400).json({ message: error.message });
  }
};
export async function changePassword(req, res) {
  await ChangePassword(req.user.userId, req.body.currentPassword, req.body.newPassword);
  res.clearCookie("refreshToken", cookieOptions);
  res.json({ message: "Password changed" });
}

export const getAllUsers = async (req, res) => {
  try {
    const users = await GetAllUsers();

    res.status(200).json(users);
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message,
    });
  }
};
export const getUserById = async (req, res) => {
  try {
    const user = await GetUserById(req.params.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json(user);
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message,
    });
  }
};
export const updateUserRole = async (req, res) => {
  try {
    const user = await UpdateUserRole(req.user.userId, req.params.id, req.body.role);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json(user);
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message,
    });
  }
};
export const deleteUser = async (req, res) => {
  try {
    const user = await DeleteUser(req.user.userId, req.params.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json({
      message: "User deleted successfully",
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message,
    });
  }
};
export const RefreshAccessToken = async (req, res) => {
  const token = req.cookies.refreshToken;
  const data = await refreshAccessToken(token);
  if (!data) {
    return res.status(401).json({
      message: "Session expired.Please log in again",
    });
  }
  const remainingTime = new Date(data.expiresAt).getTime() - Date.now();
  res.cookie("refreshToken", data.refreshToken, {
    ...cookieOptions,
    maxAge: remainingTime,
  });
  return res.status(200).json({ token: data.token });
};
export const logoutUser = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;

    await LogoutUser(token);

    res.clearCookie("refreshToken", cookieOptions);

    return res.status(200).json({
      message: "Logged out successfully",
    });
  } catch (error) {

    return res.status(500).json({
      message: "Unable to logout",
    });
  }
};
