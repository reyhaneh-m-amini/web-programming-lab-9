import express from "express";
import cors from "cors";
import {getAllBooks,getBookById,getStats} from "./booksStore.js";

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

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
