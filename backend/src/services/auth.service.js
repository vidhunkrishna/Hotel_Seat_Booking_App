import { userModel } from "../models/user.models.js";
import mongoose from "mongoose";
import { hotelModel } from "../models/hotel.model.js";
import { requestError } from "../middleware/errors.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { refreshTokenModel } from "../models/refreshToken.model.js";
const generateToken = (user) => {
  return jwt.sign(
    { userId: user._id, role: user.role, version: user.tokenVersion || 0 },
    process.env.SECRET_KEY,
    { expiresIn: "15m" },
  );
};
function validatePassword(password) {
  if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password) > 72) {
    throw requestError("Use at least 8 characters and at most 72 bytes for your password");
  }
}

export const RegisterUser = async (data) => {
  const { name, email, password } = data;
  validatePassword(password);
  const hashedpassword = await bcrypt.hash(password, 10);
  const dat = await userModel.create({ name, email, password: hashedpassword });
  return dat;
};
const hashToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};
export const LoginUser = async (data) => {
  if (typeof data.email !== "string" || typeof data.password !== "string") return null;
  const datas = await userModel.findOne({
    email: data.email,
    removedAt: null,
  });
  if (!datas) {
    return null;
  }
  const dat = datas.toObject();
  if (dat) {
    const correct = await bcrypt.compare(data.password, dat.password);
    if (correct) {
      const { password, ...user } = dat;
      const token = generateToken(user);
      const refreshToken = await generateRefreshToken(user._id, user.tokenVersion || 0);
      return {
        user: user,
        token: token,
        refreshToken: refreshToken,
      };
    } else {
      return null;
    }
  }
};
export const GetUser = async (id) => {
  return await userModel.findOne({ _id: id }).select("name email role");
};
export const UpdateMyUser = async (userId, data) => {
  const { name, email } = data;

  return await userModel
    .findByIdAndUpdate(
      userId,
      {
        name,
        email,
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    )
    .select("name email role");
};

export async function ChangePassword(userId, currentPassword, newPassword) {
  validatePassword(newPassword);
  const user = await userModel.findOne({ _id: userId, removedAt: null });
  if (typeof currentPassword !== "string" || !user || !await bcrypt.compare(currentPassword, user.password)) {
    throw requestError("Current password is incorrect");
  }
  if (await bcrypt.compare(newPassword, user.password)) throw requestError("Choose a different new password");
  const hash = await bcrypt.hash(newPassword, 10);
  await mongoose.connection.transaction(async session => {
    const changed = await userModel.updateOne({ _id: userId, password: user.password, removedAt: null },
      { $set: { password: hash }, $inc: { tokenVersion: 1 } }, { session, runValidators: true });
    if (!changed.modifiedCount) throw requestError("Your account changed. Sign in again", 409);
    await refreshTokenModel.updateMany({ user: userId, revokedAt: null }, { revokedAt: new Date() }, { session });
  });
}
export const GetAllUsers = async () => {
  return await userModel.find({ removedAt: null }).select("name email role");
};

export const GetUserById = async (id) => {
  return await userModel.findOne({ _id: id, removedAt: null }).select("name email role");
};

async function manageUser(actorId, id, role) {
  if (String(actorId) === String(id)) throw requestError("Another super administrator must manage your account", 409);
  return mongoose.connection.transaction(async session => {
    const actor = await userModel.findOneAndUpdate({ _id: actorId, role: "super_admin", removedAt: null },
      { $inc: { __v: 1 } }, { session });
    if (!actor) throw requestError("Super administrator access required", 403);
    const user = await userModel.findOne({ _id: id, removedAt: null }).session(session);
    if (!user) throw requestError("User not found", 404);
    if ((!role || role === "user") && await hotelModel.exists({ admin: id }).session(session)) {
      throw requestError("Assign this user's hotels to another administrator first", 409);
    }
    if (role) user.role = role;
    else {
      user.removedAt = new Date();
      await refreshTokenModel.updateMany({ user: id, revokedAt: null }, { revokedAt: new Date() }, { session });
    }
    await user.save({ session });
    return { _id: user._id, name: user.name, email: user.email, role: user.role };
  });
}

export const UpdateUserRole = (actorId, id, role) => {
  if (!["user", "hotel_admin", "super_admin"].includes(role)) throw requestError("Invalid role");
  return manageUser(actorId, id, role);
};
export const DeleteUser = (actorId, id) => manageUser(actorId, id, null);
export const generateRefreshToken = async (userId, tokenVersion) => {
  const refreshToken = crypto.randomBytes(64).toString("hex");
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await refreshTokenModel.create({
    user: userId,
    tokenVersion,
    tokenHash,
    expiresAt,
  });
  return refreshToken;
};
export const refreshAccessToken = async (refreshToken) => {
  if (!refreshToken) {
    return null;
  }
  const tokenHash = hashToken(refreshToken);
  const storedToken = await refreshTokenModel.findOne({
    tokenHash,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!storedToken) return null;
  const user = await userModel.findOne({ _id: storedToken.user, removedAt: null });
  if (!user || (storedToken.tokenVersion || 0) !== (user.tokenVersion || 0)) return null;
  const newRefreshToken = crypto.randomBytes(64).toString("hex");
  const newTokenHash = hashToken(newRefreshToken);
  const rotatedToken = await refreshTokenModel.findOneAndUpdate(
    {
      _id: storedToken._id,
      tokenHash,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        previousHash: tokenHash,
        tokenHash: newTokenHash,
      },
    },
    {
      returnDocument: "after",
    },
  );
  if (!rotatedToken) return null;
  const token = generateToken(user);
  return {
    token,
    refreshToken: newRefreshToken,
    expiresAt: rotatedToken.expiresAt,
  };
};
export const LogoutUser = async (refreshToken) => {
  if (!refreshToken) {
    return;
  }

  const tokenHash = hashToken(refreshToken);

  await refreshTokenModel.findOneAndUpdate(
    {
      $or: [{ tokenHash }, { previousHash: tokenHash }],
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    },
  );
};
