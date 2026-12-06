import mongoose from "mongoose";

// isObjectIdOrHexString only accepts a real ObjectId or a 24-character hex string.
export const isValidId = (id) => mongoose.isObjectIdOrHexString(id);

// For routes with an :id parameter: a malformed id is a 400 before any database call.
export function validateId(req, res, next) {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ error: "Invalid id." });
  }
  next();
}
