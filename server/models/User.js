import mongoose from "mongoose";
import { jsonOptions } from "./toJSON.js";

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, "Email is required."],
      trim: true,
      lowercase: true,
      maxlength: [254, "Email is too long."],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Email must be a valid address."],
      unique: true,
    },
    // Only the bcrypt hash is stored. select: false keeps it out of every query by default;
    // login asks for it explicitly with .select("+passwordHash").
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: { values: ["user", "admin"], message: "Role must be user or admin." },
      default: "user",
    },
  },
  { timestamps: true, toJSON: jsonOptions }
);

export default mongoose.model("User", userSchema);
