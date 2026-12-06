import express from "express";
import cors from "cors";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Author from "./models/Author.js";
import User from "./models/User.js";
import Book, { GENRES } from "./models/Book.js";
import { requireAuth, requireRole } from "./middleware/auth.js";
import { requestLogger } from "./middleware/logger.js";
import { validateId, isValidId } from "./middleware/validateId.js";

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";

const app = express();

app.use(requestLogger);
app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ["Location", "X-Total-Count"] }));
app.use(express.json());

// ---------- helpers ----------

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
        : field === "email"
          ? "An account with this email already exists."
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

// ---------- authentication (public routes) ----------

const BCRYPT_COST = 12;
// bcrypt only looks at the first 72 BYTES of a password; longer ones are refused so that
// two different long passwords can never be silently treated as the same one.
const MAX_PASSWORD_BYTES = 72;
const MIN_PASSWORD_LENGTH = 8;

function checkPassword(password) {
  if (typeof password !== "string") return "password must be a string.";
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `password must have at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
    return `password must be at most ${MAX_PASSWORD_BYTES} bytes.`;
  }
  return null;
}

app.post("/api/auth/register", route(async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== "string") return res.status(400).json({ error: "email must be a string." });
  const passwordError = checkPassword(password);
  if (passwordError) return res.status(400).json({ error: passwordError });

  // Only email and the hash are used: a "role" (or any other field) in the body is ignored,
  // so every registration creates a normal user.
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const user = await User.create({ email, passwordHash });

  res.status(201).json(user);
}));

// A real hash to compare against when the email is unknown, so that "unknown email" and
// "wrong password" take about the same time (otherwise the missing bcrypt call would leak it).
const DUMMY_HASH = await bcrypt.hash("dummy-password-for-timing", BCRYPT_COST);

function invalidCredentials(res) {
  return res
    .status(401)
    .set("WWW-Authenticate", "Bearer")
    .json({ error: "Invalid email or password." });
}

app.post("/api/auth/login", route(async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "email and password must be strings." });
  }

  // passwordHash is excluded from queries by default, so it is requested explicitly here
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");

  // Always run one bcrypt comparison, whether or not the user exists
  const tooLong = Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES;
  const matches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || tooLong || !matches) return invalidCredentials(res);

  // The payload holds the id (sub) and the role, nothing else
  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: process.env.JWT_EXPIRES_IN || "1h",
  });

  res.json({ token, user });
}));

// ---------- everything below needs a signed-in user ----------
// requireAuth is attached to path PREFIXES, so a route added later under one of them is
// protected automatically. Public routes (register, login) are registered above this point.
app.use("/api/me", requireAuth);
app.use("/api/books", requireAuth);
app.use("/api/stats", requireAuth);
app.use("/api/authors", requireAuth);

app.get("/api/me", (req, res) => {
  res.json(req.user);
});

// ---------- authors ----------

const AUTHOR_FIELDS = ["name", "born"];

app.get("/api/authors", route(async (req, res) => {
  res.json(await Author.find().sort({ name: 1 }));
}));

app.get("/api/authors/:id", validateId, route(async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: "Author not found." });
  res.json(author);
}));

app.post("/api/authors", route(async (req, res) => {
  const author = new Author(pick(req.body, AUTHOR_FIELDS));
  await author.save();
  res.status(201).location(`/api/authors/${author.id}`).json(author);
}));

app.patch("/api/authors/:id", requireRole("admin"), validateId, route(async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: "Author not found." });
  author.set(pick(req.body, AUTHOR_FIELDS));
  await author.save();
  res.json(author);
}));

app.delete("/api/authors/:id", requireRole("admin"), validateId, route(async (req, res) => {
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
  const { sort, order, limit, page } = parsed;
  // Every book query includes the owner
  const filter = { ...parsed.filter, owner: req.user._id };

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

app.get("/api/books/:id", validateId, route(async (req, res) => {
  // A book of another user is "not found" exactly like a book that does not exist
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id }).populate("author");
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

  // owner comes from the token, never from the body (pick() ignores it)
  const book = new Book({ ...pick(req.body, BOOK_FIELDS), owner: req.user._id });
  await book.save();
  await book.populate("author");
  res.status(201).location(`/api/books/${book.id}`).json(book);
}));

// PUT replaces the book: the body must be complete, omitted optional fields go back to defaults
app.put("/api/books/:id", validateId, route(async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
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
app.patch("/api/books/:id", validateId, route(async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
  if (!book) return res.status(404).json({ error: "Book not found." });

  const authorError = await checkAuthor(req.body?.author);
  if (authorError) return res.status(400).json({ error: authorError });

  book.set(pick(req.body, BOOK_FIELDS));
  await book.save();
  await book.populate("author");
  res.json(book);
}));

app.delete("/api/books/:id", validateId, route(async (req, res) => {
  const book = await Book.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!book) return res.status(404).json({ error: "Book not found." });
  res.status(204).send();
}));

// Statistics are computed by the database on every request, nothing is stored.
app.get("/api/stats", route(async (req, res) => {
  const [result] = await Book.aggregate([
    // Only the caller's own books are counted
    { $match: { owner: req.user._id } },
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

// The secret signs every token: refuse to run with a missing or weak one.
function checkJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    console.error(
      "JWT_SECRET is missing or shorter than 32 characters. " +
        'Generate one with: node -e "import(\'crypto\').then(c => console.log(c.randomBytes(48).toString(\'hex\')))"'
    );
    process.exit(1);
  }
}

async function start() {
  checkJwtSecret();
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    // Make sure the indexes (unique rules) exist before accepting requests
    // syncIndexes also drops the old unique index of Assignment 10 ({ title, author })
    // that would wrongly stop two users from owning the same book.
    await Promise.all([Author.init(), Book.syncIndexes(), User.init()]);
  } catch (err) {
    console.error(`Could not connect to MongoDB at ${MONGODB_URI}: ${err.message}`);
    process.exit(1);
  }
  console.log("Connected to MongoDB");
  app.listen(PORT, () => console.log(`Server is running on http://localhost:${PORT}`));
}

start();
