# Web Programming Assignment 11 - Reading List with Users, JWT and Roles

The Reading List application is now **multi-user**: people register and log in, the API recognises them with **JSON Web Tokens**, every user works only with **their own books**, and some actions (changing or deleting authors) are reserved for **administrators**. The database is MongoDB (local Docker), as in Assignment 10. The state of Assignment 10 is tagged `assignment10-final`.

## 1. How to Run the Project

### Database

```bash
docker compose up -d        # MongoDB 8 on 127.0.0.1:27017, data in the named volume mongo-data
```

### Server

```bash
cd server
cp .env.example .env        # then edit it: at least JWT_SECRET, SEED_PASSWORD, ADMIN_*
npm install
npm run seed                # users, authors and books (empties those three collections first)
npm run seed-admin          # creates (or replaces) the administrator from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev                 # node --watch, or `npm start`
```

The API runs at `http://localhost:3000`.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port of the API |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The single origin allowed by CORS |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` | MongoDB connection string |
| `JWT_SECRET` | none, **required** | Signs the tokens, at least 32 characters. The server exits at start-up if it is missing or shorter |
| `JWT_EXPIRES_IN` | `1h` | Lifetime of a token |
| `SEED_PASSWORD` | none, **required by `npm run seed`** | Password of the demo users (`alice@example.com`, `bob@example.com`, `admin@example.com`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | none, required by `npm run seed-admin` | The administrator that script creates or replaces |

A strong secret can be generated with Node's `crypto` module:

```bash
node -e "import('crypto').then(c => console.log(c.randomBytes(48).toString('hex')))"
```

`.env` files are listed in `.gitignore` and are never committed; `server/.env.example` contains placeholders only.

### Client

```bash
cd client
cp .env.example .env        # VITE_API_URL=http://localhost:3000
npm install
npm run dev
```

The client runs at `http://localhost:5173`. Log in with one of the seeded users, or create an account on the login page.

## 2. File Organization

```text
compose.yaml
server/
├── models/
│   ├── Book.js             book schema, now with a required `owner` and a per-owner unique index
│   ├── Author.js
│   ├── User.js             email, passwordHash (select: false), role
│   └── toJSON.js           toJSON transform shared by all models (also removes passwordHash)
├── middleware/
│   ├── auth.js             requireAuth, requireRole
│   ├── logger.js           request logger
│   └── validateId.js       validateId (+ isValidId)
├── server.js               routes, error helper, fallbacks, start-up checks
├── seed.js                 npm run seed
├── seed-admin.js           npm run seed-admin
└── .env.example
client/src/
├── api/                    request.js (token + 401 handler), auth.js, books.js, authors.js
├── components/             AuthorPanel, BookForm, BookItem, ErrorMessage, Pagination, StatsPanel
├── pages/                  LoginPage.jsx, BooksPage.jsx
├── AuthContext.jsx         AuthProvider + useAuth
├── ProtectedRoute.jsx
├── session.js              read / write / clear the stored session
├── App.jsx                 routes
└── main.jsx
```

## 3. Order of the Middleware

Registered in this order in `server.js` (no `express.Router` is used):

1. **`requestLogger`**: first, so every request is logged when its response finishes, including the ones rejected later. It logs method, URL, status and duration, never a body or the `Authorization` header.
2. **`cors({ origin: CLIENT_ORIGIN })`**: before any authentication, because the browser's **preflight** (`OPTIONS`) request cannot carry a token and must be answered with the CORS headers.
3. **`express.json()`**: parses the body before the routes need it.
4. **Public routes** `POST /api/auth/register` and `POST /api/auth/login`: registered *above* the authentication lines so they stay open.
5. **`requireAuth` on the prefixes** `/api/me`, `/api/books`, `/api/stats` and `/api/authors`: a route added later under one of these prefixes is protected automatically.
6. **Per route:** `requireRole("admin")` (author `PATCH` and `DELETE`) and then **`validateId`**. Authorization comes first, so a normal user gets `403` and never learns whether the id was valid.
7. **404 fallback** for unknown `/api` paths, then the **malformed JSON** handler, then the four-parameter **error middleware** (`500`, generic message, details only in the server log).

## 4. Design Notes

- **Passwords:** hashed with `bcrypt`, cost 12. Only `passwordHash` is stored; it has `select: false` and the shared `toJSON` transform deletes it as well, so it cannot leak by accident. `password` is never stored, logged or returned. Passwords must have 8 to 72 **bytes** (see the self-study notes).
- **Tokens:** HS256, payload `{ sub, role }` plus the standard `iat` and `exp`, one hour by default. Verification pins `algorithms: ['HS256']`. After the signature is checked, `requireAuth` loads the user from the database, so a token of a deleted user is refused and `req.user.role` is the *current* role, not the one written in the token.
- **Errors in `requireAuth`:** a missing, malformed, tampered or expired token, or a user that no longer exists, is a `401` with `WWW-Authenticate: Bearer` and a generic message. A *database error* while loading the user is passed on with `next(err)` and becomes a `500`.
- **Ownership:** `owner` is set from `req.user` when a book is created, is ignored in request bodies and cannot be changed by `PUT` or `PATCH`. Every book query (list, one, update, delete, count and the statistics aggregation) includes the owner, so a book of another user simply does not exist for the caller (`404`).
- **Uniqueness:** the unique index of books is `{ owner, title, author }` with a case-insensitive collation. The server calls `Book.syncIndexes()` at start-up so the old Assignment 10 index `{ title, author }` is dropped.
- **Authors** are shared by all users: any signed-in user can list and add them, only an administrator can rename or delete them. Deleting an author who still has books (of any user) is a `409`.
- **Client:** the session (`{ token, user }`, nothing else) is kept in `localStorage`; the request helper reads the token when the module loads, so even the first request after a reload is authenticated. A `401` to a request that carried a token logs the user out and shows "Your session has expired". Login and registration are sent without the old token (`skipAuth`).
