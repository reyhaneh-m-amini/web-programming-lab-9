import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import Author from "./models/Author.js";
import Book, { GENRES } from "./models/Book.js";

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";

const app = express();

app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ["Location", "X-Total-Count"] }));
app.use(express.json());

// ---------- helpers ----------

// A malformed id is a 400. isObjectIdOrHexString only accepts a real ObjectId or a
// 24-character hex string (isValidObjectId is looser, e.g. it also accepts a 12-byte Buffer).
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

// ---------- books ----------

const BOOK_FIELDS = ["title", "author", "year", "genre", "read", "rating", "tags"];
const SORT_FIELDS = ["title", "year", "rating", "createdAt"];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Validates the query string of GET /api/books. Returns { error } or { filter, sort, ... }.
function parseBookQuery(query) {
  // A repeated parameter (?genre=a&genre=b) arrives as an array
  if (Object.values(query).some((value) => typeof value !== "string")) {
    return { error: "Query parameters must be single values." };
  }
  const { genre, read, author, tag, q, sort = "createdAt", order = "asc", limit = "10", page = "1" } = query;

  if (genre !== undefined && !GENRES.includes(genre)) return { error: "Invalid genre." };
  if (read !== undefined && read !== "true" && read !== "false") return { error: "read must be true or false." };
  if (author !== undefined && !isValidId(author)) return { error: "author must be a valid author id." };
  if (!SORT_FIELDS.includes(sort)) return { error: `sort must be one of: ${SORT_FIELDS.join(", ")}.` };
  if (order !== "asc" && order !== "desc") return { error: "order must be asc or desc." };
  if (!/^\d+$/.test(limit) || Number(limit) < 1 || Number(limit) > 50) {
    return { error: "limit must be an integer from 1 to 50." };
  }
  if (!/^\d+$/.test(page) || Number(page) < 1) return { error: "page must be an integer of 1 or more." };

  const filter = {};
  if (genre) filter.genre = genre;
  if (read) filter.read = read === "true";
  if (author) filter.author = author;
  if (tag) filter.tags = tag.toLowerCase();
  if (q) filter.title = { $regex: escapeRegex(q), $options: "i" };

  return { filter, sort, order, limit: Number(limit), page: Number(page) };
}

app.get("/api/books", route(async (req, res) => {
  const parsed = parseBookQuery(req.query);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { filter, sort, order, limit, page } = parsed;

  const query = Book.find(filter)
    // _id as a tie-breaker keeps the pages stable
    .sort({ [sort]: order === "asc" ? 1 : -1, _id: 1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate("author");
  // Titles sort case-insensitively
  if (sort === "title") query.collation({ locale: "en", strength: 2 });

  // The page and the total (same filter, before paging) are independent: run them together
  const [books, total] = await Promise.all([query, Book.countDocuments(filter)]);

  res.set("X-Total-Count", String(total)).json(books);
}));

app.get("/api/books/:id", route(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: "Invalid book id." });
  const book = await Book.findById(req.params.id).populate("author");
  if (!book) return res.status(404).json({ error: "Book not found." });
  res.json(book);
}));

// Returns an error message when `author` is not the id of an existing author.
async function checkAuthor(author) {
  if (author === undefined || author === null) return null; // "required" is the schema's job
  if (typeof author !== "string" || !isValidId(author)) {
    return "author must be the id of an existing author.";
  }
  if (!(await Author.exists({ _id: author }))) return "author does not exist.";
  return null;
}

app.post("/api/books", route(async (req, res) => {
  const authorError = await checkAuthor(req.body?.author);
  if (authorError) return res.status(400).json({ error: authorError });

  const book = new Book(pick(req.body, BOOK_FIELDS));
  await book.save();
  await book.populate("author");
  res.status(201).location(`/api/books/${book.id}`).json(book);
}));

// PUT replaces the book: the body must be complete, omitted optional fields go back to defaults
app.put("/api/books/:id", route(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: "Invalid book id." });
  const book = await Book.findById(req.params.id);
  if (!book) return res.status(404).json({ error: "Book not found." });

  const authorError = await checkAuthor(req.body?.author);
  if (authorError) return res.status(400).json({ error: authorError });

  const body = req.body ?? {};
  book.set({
    title: body.title,
    author: body.author,
    year: body.year,
    genre: body.genre ?? "other",
    read: body.read ?? false,
    rating: body.rating ?? null,
    tags: body.tags ?? [],
  });
  await book.save();
  await book.populate("author");
  res.json(book);
}));

// PATCH changes only the fields that were sent. find -> change -> save() so that
// Mongoose validates the book as a whole.
app.patch("/api/books/:id", route(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: "Invalid book id." });
  const book = await Book.findById(req.params.id);
  if (!book) return res.status(404).json({ error: "Book not found." });

  const authorError = await checkAuthor(req.body?.author);
  if (authorError) return res.status(400).json({ error: authorError });

  book.set(pick(req.body, BOOK_FIELDS));
  await book.save();
  await book.populate("author");
  res.json(book);
}));

app.delete("/api/books/:id", route(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: "Invalid book id." });
  const book = await Book.findByIdAndDelete(req.params.id);
  if (!book) return res.status(404).json({ error: "Book not found." });
  res.status(204).send();
}));

// Statistics are computed by the database on every request, nothing is stored.
app.get("/api/stats", route(async (req, res) => {
  const [result] = await Book.aggregate([
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              read: { $sum: { $cond: ["$read", 1, 0] } },
              averageRating: { $avg: "$rating" }, // $avg ignores null: null if nothing is rated
            },
          },
        ],
        genres: [{ $group: { _id: "$genre", count: { $sum: 1 } } }],
      },
    },
  ]);

  const totals = result.totals[0] ?? { total: 0, read: 0, averageRating: null };
  res.json({
    total: totals.total,
    read: totals.read,
    unread: totals.total - totals.read,
    averageRating:
      totals.averageRating === null ? null : Math.round(totals.averageRating * 10) / 10,
    byGenre: Object.fromEntries(result.genres.map((g) => [g._id, g.count])),
  });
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
