import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "./models/User.js";
import Author from "./models/Author.js";
import Book from "./models/Book.js";

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";
const SEED_PASSWORD = process.env.SEED_PASSWORD;

const users = [
  { email: "alice@example.com", role: "user" },
  { email: "bob@example.com", role: "user" },
  { email: "admin@example.com", role: "admin" },
];

const authors = [
  { name: "J.R.R. Tolkien", born: 1892 },
  { name: "George Orwell", born: 1903 },
  { name: "Jane Austen", born: 1775 },
  { name: "Carl Sagan", born: 1934 },
  { name: "Yuval Noah Harari", born: 1976 },
];

// `owner` is the e-mail of the user and `author` the name of the author;
// both are replaced by the real ids below. The books are spread between the two normal users.
const books = [
  { owner: "alice@example.com", title: "The Hobbit", author: "J.R.R. Tolkien", year: 1937, genre: "fantasy", read: true, rating: 5, tags: ["adventure", "classic"] },
  { owner: "alice@example.com", title: "The Fellowship of the Ring", author: "J.R.R. Tolkien", year: 1954, genre: "fantasy", read: true, rating: 4, tags: ["epic"] },
  { owner: "alice@example.com", title: "1984", author: "George Orwell", year: 1949, genre: "fiction", read: true, rating: 5, tags: ["dystopia", "classic"] },
  { owner: "alice@example.com", title: "Cosmos", author: "Carl Sagan", year: 1980, genre: "science", tags: ["space"] },
  { owner: "bob@example.com", title: "1984", author: "George Orwell", year: 1949, genre: "fiction" },
  { owner: "bob@example.com", title: "Animal Farm", author: "George Orwell", year: 1945, genre: "fiction" },
  { owner: "bob@example.com", title: "Pride and Prejudice", author: "Jane Austen", year: 1813, genre: "fiction", read: true },
  { owner: "bob@example.com", title: "Sapiens", author: "Yuval Noah Harari", year: 2011, genre: "history", read: true, rating: 4, tags: ["history", "humanity"] },
  { owner: "bob@example.com", title: "The Silmarillion", author: "J.R.R. Tolkien", year: 1977, genre: "fantasy" },
];

async function seed() {
  if (!SEED_PASSWORD) {
    console.error("SEED_PASSWORD is missing. Set it in server/.env (see .env.example).");
    process.exit(1);
  }

  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

    // Empty everything first so the script can run repeatedly
    await Promise.all([Book.deleteMany({}), Author.deleteMany({}), User.deleteMany({})]);
    await Promise.all([User.init(), Author.init(), Book.syncIndexes()]);

    const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);
    const createdUsers = await User.create(users.map((u) => ({ ...u, passwordHash })));
    const createdAuthors = await Author.create(authors);

    const userId = new Map(createdUsers.map((u) => [u.email, u._id]));
    const authorId = new Map(createdAuthors.map((a) => [a.name, a._id]));

    await Book.create(
      books.map((b) => ({ ...b, owner: userId.get(b.owner), author: authorId.get(b.author) }))
    );

    console.log(`Seeded ${users.length} users, ${authors.length} authors and ${books.length} books.`);
  } catch (err) {
    console.error("Seeding failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
