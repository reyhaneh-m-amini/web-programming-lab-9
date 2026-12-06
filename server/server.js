
import express from "express";
import cors from "cors";
import {getAllBooks, getBookById, getStats, addBook, replaceBook, updateBook, deleteBook } from "./booksStore.js";
import { validateBook, genres } from "./validate.js";

const app = express();

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(cors({
    origin: CLIENT_ORIGIN
}));

app.use(express.json());

app.get("/api/books", async (req, res) => {
    const {
        genre,
        read,
        q,
        sort = "id",
        order = "asc",
        limit = "50",
        page = "1"
    } = req.query;

    const validSortFields = ["id", "title", "author", "year", "rating"];

    if (
        Object.values(req.query).some((value) => Array.isArray(value)) ||
        (genre && !genres.includes(genre)) ||
        (read !== undefined && read !== "true" && read !== "false") ||
        !validSortFields.includes(sort) ||
        (order !== "asc" && order !== "desc") ||
        !/^\d+$/.test(limit) ||
        !/^\d+$/.test(page) ||
        Number(limit) < 1 ||
        Number(limit) > 50 ||
        Number(page) < 1
    ) {
        return res.status(400).json({
            error: "Invalid query parameters."
        });
    }

    let books = await getAllBooks();

    if (genre) {
        books = books.filter((book) => book.genre === genre);
    }

    if (read !== undefined) {
        books = books.filter((book) => book.read === (read === "true"));
    }

    if (q) {
        const search = q.toLowerCase();

        books = books.filter((book) =>
            book.title.toLowerCase().includes(search) ||
            book.author.toLowerCase().includes(search)
        );
    }

    books.sort((a, b) => {
        if (sort === "rating" && a.rating === null) {
            return b.rating === null ? 0 : 1;
        }

        if (sort === "rating" && b.rating === null) {
            return -1;
        }

        let result;

        if (sort === "title" || sort === "author") {
            result = a[sort].localeCompare(b[sort]);
        } else {
            result = a[sort] - b[sort];
        }

        return order === "desc" ? -result : result;
    });

    const startIndex = (Number(page) - 1) * Number(limit);
    const endIndex = startIndex + Number(limit);

    const paginatedBooks = books.slice(startIndex, endIndex);

    res.json(paginatedBooks);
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
    const body = req.body || {};

    const data = {
        title: body.title,
        author: body.author,
        year: body.year,
        genre: body.genre,
        read: body.read ?? false,
        rating: body.rating ?? null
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

    const body = req.body || {};

    const data = {
        title: body.title,
        author: body.author,
        year: body.year,
        genre: body.genre,
        read: body.read,
        rating: body.rating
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

    const body = req.body || {};

    allowedFields.forEach((field) => {
        if (body[field] !== undefined) {
            changes[field] = body[field];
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

// Test route for the error handler
app.get("/api/crash", async (req, res) => {
    throw new Error("Test server error.");
});

// API 404 handler
app.use("/api", (req, res) => {
    res.status(404).json({
        error: "Not found"
    });
});

// Handle invalid JSON
app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            error: "Invalid JSON."
        });
    }

    next(err);
});

// General error handler
app.use((err, req, res, next) => {
    console.error(err);

    res.status(500).json({
        error: "Something went wrong"
    });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
