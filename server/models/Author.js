import mongoose from "mongoose";
import { jsonOptions } from "./toJSON.js";

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Author name is required."],
      trim: true,
      minlength: [1, "Author name must have at least 1 character."],
      maxlength: [100, "Author name must have at most 100 characters."],
      unique: true,
    },
    born: {
      type: Number,
      min: [1000, "Birth year must be 1000 or later."],
      max: [new Date().getFullYear(), "Birth year cannot be in the future."],
      validate: {
        validator: Number.isInteger,
        message: "Birth year must be an integer.",
      },
    },
  },
  { timestamps: true, toJSON: jsonOptions }
);

export default mongoose.model("Author", authorSchema);
