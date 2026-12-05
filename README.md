# Web Programming Assignment 10 - Reading List with MongoDB

The Reading List application from Assignment 9, now backed by a real **MongoDB** database through **Mongoose**. Books survive a restart, every book references an **author**, and tags are embedded in the book. The database runs locally with **Docker Compose** (no Atlas is used).

## 1. How to Run the Project

### Database

```bash
docker compose up -d        # MongoDB 8 on 127.0.0.1:27017, data in the named volume mongo-data
```

### Server

```bash
cd server
cp .env.example .env        # then edit the values if you need to
npm install
npm run seed                # empties authors + books, then inserts 5 authors and 8 books
npm run dev                 # node --watch, or `npm start`
```

The API runs at `http://localhost:3000`.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port of the API |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The single origin allowed by CORS |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` | MongoDB connection string |

The server connects to MongoDB **before** it listens. If the connection fails (5 second timeout) it prints a clear message and exits with code 1.

### Client

```bash
cd client
cp .env.example .env        # VITE_API_URL=http://localhost:3000
npm install
npm run dev
```

The client runs at `http://localhost:5173`.

## 2. File Organization

```text
compose.yaml                MongoDB service (mongo:8, 127.0.0.1 only, named volume)
server/
├── models/
│   ├── Author.js           author schema (unique name)
│   ├── Book.js             book schema (validation, embedded tags, unique index)
│   └── toJSON.js           the toJSON transform shared by both schemas
├── server.js               routes, error helper, fallbacks, connect-then-listen
├── seed.js                 npm run seed
├── .env.example
└── package.json
client/
├── src/
│   ├── api/
│   │   ├── request.js      the shared fetch helper (ApiError with `details`)
│   │   ├── books.js
│   │   └── authors.js
│   ├── components/         AuthorPanel, BookForm, BookItem, ErrorMessage, Pagination, StatsPanel
│   ├── bookFormHelpers.js  form <-> API body conversion
│   ├── App.jsx
│   └── main.jsx
└── .env.example
```

`booksStore.js` and `validate.js` from Assignment 9 were removed (in their own commit): the models do their work now.

## 3. Design Notes

- **Validation lives in the schemas** (types, `required`, `min`/`max`, `minlength`/`maxlength`, `enum`, defaults, a custom validator for the `rating` rule and one for the number of tags). The routes only pick the allowed fields from the body.
- **One error helper** (`sendDbError` in `server.js`) turns `ValidationError` into `400` (with `details`), `CastError` into `400` and a duplicate key (`11000`) into `409`. Every route is wrapped by `route(...)`, which calls it and passes anything else to the error middleware (`500`).
- `PUT` and `PATCH` use **find, change, `save()`**, so Mongoose validates the book as a whole.
- Deleting an author who still has books is refused with `409` by our own code, because MongoDB has no foreign keys.
- **Sorting by `rating`:** books without a rating (`null`) appear **first** when sorting ascending and **last** when sorting descending. MongoDB's sort order places `null` before every number, and I kept that natural behaviour instead of special-casing it. `_id` is always the tie-breaker, so pages are stable.
- `X-Total-Count` is exposed to the browser through CORS `exposedHeaders`, otherwise the client could not read it.
