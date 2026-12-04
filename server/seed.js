import mongoose from "mongoose";
import Author from "./models/Author.js";
import Book from "./models/Book.js";

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";

const authors = [
  { name: "J.R.R. Tolkien", born: 1892 },
  { name: "George Orwell", born: 1903 },
  { name: "Jane Austen", born: 1775 },
  { name: "Carl Sagan", born: 1934 },
  { name: "Yuval Noah Harari", born: 1976 },
];

// `author` is the author's name here; it is replaced by the real _id below.
const books = [
  { title: "The Hobbit", author: "J.R.R. Tolkien", year: 1937, genre: "fantasy", read: true, rating: 5, tags: ["adventure", "classic"] },
  { title: "The Fellowship of the Ring", author: "J.R.R. Tolkien", year: 1954, genre: "fantasy", read: true, rating: 4, tags: ["epic"] },
  { title: "The Silmarillion", author: "J.R.R. Tolkien", year: 1977, genre: "fantasy" },
  { title: "1984", author: "George Orwell", year: 1949, genre: "fiction", read: true, rating: 5, tags: ["dystopia", "classic"] },
  { title: "Animal Farm", author: "George Orwell", year: 1945, genre: "fiction" },
  { title: "Pride and Prejudice", author: "Jane Austen", year: 1813, genre: "fiction", read: true },
  { title: "Cosmos", author: "Carl Sagan", year: 1980, genre: "science", tags: ["space"] },
  { title: "Sapiens", author: "Yuval Noah Harari", year: 2011, genre: "history", read: true, rating: 4, tags: ["history", "humanity"] },
];

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

    // Empty both collections first so the script can run repeatedly
    await Promise.all([Book.deleteMany({}), Author.deleteMany({})]);
    await Promise.all([Author.init(), Book.init()]);

    const createdAuthors = await Author.create(authors);
    const idByName = new Map(createdAuthors.map((a) => [a.name, a._id]));

    // create() runs validation for every book, unlike insertMany shortcuts
    await Book.create(books.map((book) => ({ ...book, author: idByName.get(book.author) })));

    console.log(`Seeded ${authors.length} authors and ${books.length} books.`);
  } catch (err) {
    console.error("Seeding failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
