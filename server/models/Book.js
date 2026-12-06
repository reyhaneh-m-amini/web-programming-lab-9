import mongoose from "mongoose";
import { jsonOptions } from "./toJSON.js";

export const GENRES = ["fiction", "non-fiction", "science", "history", "fantasy", "other"];

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required."],
      trim: true,
      minlength: [1, "Title must have at least 1 character."],
      maxlength: [100, "Title must have at most 100 characters."],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Author",
      required: [true, "Author is required."],
    },
    // Set by the server from the authenticated user, never from the request body
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Owner is required."],
    },
    year: {
      type: Number,
      required: [true, "Year is required."],
      min: [1000, "Year must be 1000 or later."],
      max: [new Date().getFullYear(), "Year cannot be in the future."],
      validate: {
        validator: Number.isInteger,
        message: "Year must be an integer.",
      },
    },
    genre: {
      type: String,
      enum: { values: GENRES, message: "Genre must be one of: " + GENRES.join(", ") + "." },
      default: "other",
    },
    read: {
      type: Boolean,
      default: false,
    },
    rating: {
      type: Number,
      min: [1, "Rating must be between 1 and 5."],
      max: [5, "Rating must be between 1 and 5."],
      default: null,
      validate: [
        {
          validator: (value) => value === null || Number.isInteger(value),
          message: "Rating must be an integer.",
        },
        {
          // `this` is the whole document, so the rule works for PATCH too
          validator: function (value) {
            return value === null || this.read === true;
          },
          message: "A book can only be rated when it has been read.",
        },
      ],
    },
    // Embedded: tags only make sense inside their book
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          minlength: [1, "A tag must have at least 1 character."],
          maxlength: [20, "A tag must have at most 20 characters."],
        },
      ],
      default: [],
      validate: {
        validator: (tags) => tags.length <= 5,
        message: "A book can have at most 5 tags.",
      },
    },
  },
  { timestamps: true, toJSON: jsonOptions }
);

// Per owner: the same title (case-insensitive, via collation strength 2) and author may
// exist for two different users, but not twice for the same user.
bookSchema.index(
  { owner: 1, title: 1, author: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } }
);

export default mongoose.model("Book", bookSchema);
