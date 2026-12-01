import express from "express";
import cors from "cors";
import { getAllBooks } from "./booksStore.js";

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

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
