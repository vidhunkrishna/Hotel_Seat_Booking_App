import jwt from "jsonwebtoken";

import { userModel } from "../models/user.models.js";
export const authmiddleware = async (req, res, next) => {
  try {
    const autheader = req.headers.authorization;
    if (!autheader || !/^Bearer /i.test(autheader)) {
      return res.status(401).json({
        message: "Authorization required",
      });
    }
    const token = autheader.split(" ")[1];
    if (!token) {
      return res.status(401).json({
        message: "Authorization required",
      });
    }
    const decode = jwt.verify(token, process.env.SECRET_KEY);
    const current = await userModel.findOne({ _id: decode.userId, removedAt: null }).select("role tokenVersion");
    if (!current || (current.tokenVersion || 0) !== (decode.version || 0)) {
      return res.status(401).json({ message: "Please sign in again" });
    }
    req.user = { userId: decode.userId, role: current.role };
    next();
  } catch (error) {
    if (!["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(error.name)) return next(error);
    return res.status(401).json({ message: "Invalid or expired access token" });
  }
};
