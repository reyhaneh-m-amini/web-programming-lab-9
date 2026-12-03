import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import Author from "./models/Author.js";
import Book from "./models/Book.js";

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";

const app = express();

app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ["Location", "X-Total-Count"] }));
app.use(express.json());

// ---------- helpers ----------

// A malformed id is a 400. isObjectIdOrHexString only accepts real 24-char hex ids
// (isValidObjectId also accepts any 12-character string).
const isValidId = (id) => mongoose.isObjectIdOrHexString(id);

// The one place where database errors become HTTP answers.
// Returns true when it answered, false when the error is not ours to translate.
function sendDbError(err, res) {
  if (err instanceof mongoose.Error.ValidationError) {
    res.status(400).json({
      error: "Validation failed.",
      details: Object.values(err.errors).map((e) => e.message),
    });
    return true;
  }
  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: `Invalid value for "${err.path}".` });
    return true;
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern ?? {})[0];
    const message =
      field === "name"
        ? "An author with this name already exists."
        : "A book with this title and author already exists.";
    res.status(409).json({ error: message });
    return true;
  }
  return false;
}

// Wraps an async route: database errors are translated, anything else is a real 500.
const route = (handler) => async (req, res, next) => {
  try {
    await handler(req, res);
  } catch (err) {
    if (!sendDbError(err, res)) next(err);
  }
};

const pick = (body, fields) =>
  Object.fromEntries(fields.filter((f) => body?.[f] !== undefined).map((f) => [f, body[f]]));

// ---------- authors ----------

const AUTHOR_FIELDS = ["name", "born"];

app.get("/api/authors", route(async (req, res) => {
  res.json(await Author.find().sort({ name: 1 }));
}));

app.get("/api/authors/:id", route(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: "Invalid author id." });
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: "Author not found." });
  res.json(author);
}));

app.post("/api/authors", route(async (req, res) => {
  const author = new Author(pick(req.body, AUTHOR_FIELDS));
  await author.save();
  res.status(201).location(`/api/authors/${author.id}`).json(author);
}));

app.patch("/api/authors/:id", route(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: "Invalid author id." });
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: "Author not found." });
  author.set(pick(req.body, AUTHOR_FIELDS));
  await author.save();
  res.json(author);
}));

app.delete("/api/authors/:id", route(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: "Invalid author id." });
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: "Author not found." });
  // MongoDB has no foreign keys: protect the relationship in our own code.
  const bookCount = await Book.countDocuments({ author: author._id });
  if (bookCount > 0) {
    return res.status(409).json({
      error: `This author still has ${bookCount} book(s) and cannot be deleted.`,
    });
  }
  await author.deleteOne();
  res.status(204).send();
}));

// ---------- fallbacks ----------

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Malformed JSON in a request body
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Malformed JSON in request body." });
  }
  next(err);
});

// Last resort: log the details, never expose them
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
});

// ---------- start ----------

async function start() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    // Make sure the indexes (unique rules) exist before accepting requests
    await Promise.all([Author.init(), Book.init()]);
  } catch (err) {
    console.error(`Could not connect to MongoDB at ${MONGODB_URI}: ${err.message}`);
    process.exit(1);
  }
  console.log("Connected to MongoDB");
  app.listen(PORT, () => console.log(`Server is running on http://localhost:${PORT}`));
}

start();
