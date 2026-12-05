import express from "express";
import cors from "cors";
import {getAllBooks, getBookById, getStats, addBook, replaceBook, updateBook, deleteBook} from "./booksStore.js";
import { validateBook } from "./validate.js";

const app = express();

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(cors({
    origin: CLIENT_ORIGIN
}));

app.use(express.json());

app.get("/api/books", async (req, res) => {
    const books = await getAllBooks();
    res.json(books);
}); 

app.get("/api/books/:id", async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Book ID must be a positive integer."
        });
    }

    const book = await getBookById(id);

    if (!book) {
        return res.status(404).json({
            error: "Book not found."
        });
    }

    res.json(book);
});

app.get("/api/stats", async (req, res) => {
    const stats = await getStats();
    res.json(stats);
});

// Add a new book
app.post("/api/books", async (req, res) => {
    const data = {
        title: req.body.title,
        author: req.body.author,
        year: req.body.year,
        genre: req.body.genre,
        read: req.body.read ?? false,
        rating: req.body.rating ?? null
    };

    const result = validateBook(data);

    if (!result.valid) {
        return res.status(400).json({
            error: result.errors.join(" ")
        });
    }

    const books = await getAllBooks();

    const duplicate = books.some((book) =>
        book.title.toLowerCase() === result.data.title.toLowerCase() &&
        book.author.toLowerCase() === result.data.author.toLowerCase()
    );

    if (duplicate) {
        return res.status(409).json({
            error: "A book with this title and author already exists."
        });
    }

    const newBook = await addBook(result.data);

    res.status(201)
        .location(`/api/books/${newBook.id}`)
        .json(newBook);
});

app.put("/api/books/:id", async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Book ID must be a positive integer."
        });
    }

    const data = {
        title: req.body.title,
        author: req.body.author,
        year: req.body.year,
        genre: req.body.genre,
        read: req.body.read,
        rating: req.body.rating
    };

    const result = validateBook(data);

    if (!result.valid) {
        return res.status(400).json({
            error: result.errors.join(" ")
        });
    }

    const books = await getAllBooks();

    const duplicate = books.some((book) =>
        book.id !== id &&
        book.title.toLowerCase() === result.data.title.toLowerCase() &&
        book.author.toLowerCase() === result.data.author.toLowerCase()
    );

    if (duplicate) {
        return res.status(409).json({
            error: "A book with this title and author already exists."
        });
    }

    const updatedBook = await replaceBook(id, result.data);

    if (!updatedBook) {
        return res.status(404).json({
            error: "Book not found."
        });
    }

    res.json(updatedBook);
});

app.patch("/api/books/:id", async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Book ID must be a positive integer."
        });
    }

    const existingBook = await getBookById(id);

    if (!existingBook) {
        return res.status(404).json({
            error: "Book not found."
        });
    }

    const allowedFields = [
        "title",
        "author",
        "year",
        "genre",
        "read",
        "rating"
    ];

    const changes = {};

    allowedFields.forEach((field) => {
        if (req.body[field] !== undefined) {
            changes[field] = req.body[field];
        }
    });

    const updatedData = {
        ...existingBook,
        ...changes
    };

    const result = validateBook(updatedData);

    if (!result.valid) {
        return res.status(400).json({
            error: result.errors.join(" ")
        });
    }

    const books = await getAllBooks();

    const duplicate = books.some((book) =>
        book.id !== id &&
        book.title.toLowerCase() === result.data.title.toLowerCase() &&
        book.author.toLowerCase() === result.data.author.toLowerCase()
    );

    if (duplicate) {
        return res.status(409).json({
            error: "A book with this title and author already exists."
        });
    }

    const updatedBook = await updateBook(id, result.data);

    res.json(updatedBook);
});

app.delete("/api/books/:id", async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Book ID must be a positive integer."
        });
    }

    const deleted = await deleteBook(id);

    if (!deleted) {
        return res.status(404).json({
            error: "Book not found."
        });
    }

    res.status(204).send();
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
