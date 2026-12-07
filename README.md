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

## 5. Testing Evidence

### curl

`$ALICE_TOKEN`, `$BOB_TOKEN` and `$ADMIN_TOKEN` are the tokens returned by the login of Alice, Bob and the administrator (request 6 shows Alice's); `$SEED_PASSWORD` and `$ADMIN_PASSWORD` are the values from my `.env`, which are not printed here. The ids behind the other placeholders are listed below. As before I removed the `Date`, `ETag`, `Connection`, `Keep-Alive`, `X-Powered-By` and `Vary` headers to keep the output short.

- `$ALICE_ID` = the id of `alice@example.com`, `$BOB_ID` = the id of `bob@example.com` (both from `GET /api/me`)
- `$ORWELL_ID` = the id of the author George Orwell, `$BOB_BOOK_ID` = the id of Bob's book "Sapiens"

How the special tokens were produced:

- **Tampered token** (request 11): I took Alice's valid token, decoded its payload, changed `"role":"user"` to `"role":"admin"`, encoded it again and **kept the original signature**. The signature no longer matches the payload, so `jwt.verify` fails.
- **Expired token** (request 12): signed with the real secret using `jsonwebtoken` with `expiresIn: 1` (one second) and sent two seconds later.
- **Unknown email vs wrong password** (requests 7 and 8): the status line, the `WWW-Authenticate` header and the body are identical.

### 1. 201 - registration (the answer contains no hash)

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"carol@example.com","password":"carol-password-1"}'
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 153

{"email":"carol@example.com","role":"user","createdAt":"2026-12-18T02:37:37.661Z","updatedAt":"2026-12-18T02:37:37.661Z","id":"6b249c71ec00d0463cb00c24"}
```

### 2. 201 - registration with an extra "role": "admin" field still creates a normal user

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"mallory@example.com","password":"mallory-password-1","role":"admin"}'
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 155

{"email":"mallory@example.com","role":"user","createdAt":"2026-12-18T02:37:38.067Z","updatedAt":"2026-12-18T02:37:38.067Z","id":"6b249c72ec00d0463cb00c25"}
```

### 3. 409 - duplicate email (from the unique index)

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"CAROL@example.com","password":"another-password-1"}'
HTTP/1.1 409 Conflict
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 54

{"error":"An account with this email already exists."}
```

### 4. 400 - invalid email

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"not-an-email","password":"carol-password-1"}'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 75

{"error":"Validation failed.","details":["Email must be a valid address."]}
```

### 5. 400 - password too short

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"dave@example.com","password":"short"}'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 53

{"error":"password must have at least 8 characters."}
```

### 6. 200 - login (the token is used below as $ALICE_TOKEN)

```
$ curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"alice@example.com","password":"$SEED_PASSWORD"}'
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 364

{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2YjI0OWM2YmVjNTAxOTM5MTgyMzNjMzciLCJyb2xlIjoidXNlciIsImlhdCI6MTc5NzU2MTQ1OSwiZXhwIjoxNzk3NTY1MDU5fQ.-zt7-I_7urbD4LRcfev26lNi9VJEnuxSn7v4e-eiPg0","user":{"email":"alice@example.com","role":"user","createdAt":"2026-12-18T02:37:31.287Z","updatedAt":"2026-12-18T02:37:31.287Z","id":"6b249c6bec50193918233c37"}}
```

### 7. 401 - login with a wrong password

```
$ curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"alice@example.com","password":"wrong-password-1"}'
HTTP/1.1 401 Unauthorized
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 38

{"error":"Invalid email or password."}
```

### 8. 401 - login with an unknown email (identical answer)

```
$ curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"nobody@example.com","password":"wrong-password-1"}'
HTTP/1.1 401 Unauthorized
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 38

{"error":"Invalid email or password."}
```

### 9. 200 - GET /api/me

```
$ curl --include http://localhost:3000/api/me -H 'Authorization: Bearer $ALICE_TOKEN'
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 153

{"email":"alice@example.com","role":"user","createdAt":"2026-12-18T02:37:31.287Z","updatedAt":"2026-12-18T02:37:31.287Z","id":"6b249c6bec50193918233c37"}
```

### 10. 401 - GET /api/me without a token

```
$ curl --include http://localhost:3000/api/me
HTTP/1.1 401 Unauthorized
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 36

{"error":"Authentication required."}
```

### 11. 401 - tampered token (payload changed to role admin, original signature kept)

```
$ curl --include http://localhost:3000/api/me -H 'Authorization: Bearer $TAMPERED_TOKEN'
HTTP/1.1 401 Unauthorized
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 36

{"error":"Authentication required."}
```

### 12. 401 - expired token (signed with the real secret and expiresIn: 1 second, used 2 seconds later)

```
$ curl --include http://localhost:3000/api/me -H 'Authorization: Bearer $EXPIRED_TOKEN'
HTTP/1.1 401 Unauthorized
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 36

{"error":"Authentication required."}
```

### 13. 404 - a book owned by another user (Alice asks for Bob's book)

```
$ curl --include http://localhost:3000/api/books/$BOB_BOOK_ID -H 'Authorization: Bearer $ALICE_TOKEN'
HTTP/1.1 404 Not Found
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 27

{"error":"Book not found."}
```

### 14. 201 - book created with an "owner" in the body: the owner is still the authenticated user (Alice)

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -H 'Authorization: Bearer $ALICE_TOKEN' -d '{"title":"Homage to Catalonia","author":"$ORWELL_ID","year":1938,"genre":"history","owner":"$BOB_ID"}'
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Location: /api/books/6b249c76ec00d0463cb00c28
Content-Type: application/json; charset=utf-8
Content-Length: 399

{"title":"Homage to Catalonia","author":{"name":"George Orwell","born":1903,"createdAt":"2026-12-18T02:37:31.298Z","updatedAt":"2026-12-18T02:37:31.298Z","id":"6b249c6bec50193918233c3b"},"owner":"6b249c6bec50193918233c37","year":1938,"genre":"history","read":false,"rating":null,"tags":[],"createdAt":"2026-12-18T02:37:42.917Z","updatedAt":"2026-12-18T02:37:42.917Z","id":"6b249c76ec00d0463cb00c28"}
```

### 15. 403 - a normal user deletes an author

```
$ curl --include -X DELETE http://localhost:3000/api/authors/$ORWELL_ID -H 'Authorization: Bearer $ALICE_TOKEN'
HTTP/1.1 403 Forbidden
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 50

{"error":"You do not have permission to do this."}
```

### 16. 409 - the administrator deletes an author who still has books (allowed, but refused because of the books)

```
$ curl --include -X DELETE http://localhost:3000/api/authors/$ORWELL_ID -H 'Authorization: Bearer $ADMIN_TOKEN'
HTTP/1.1 409 Conflict
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 66

{"error":"This author still has 4 book(s) and cannot be deleted."}
```

### 17. 204 - the administrator deletes an author without books (Alice had created it: any user may add authors)

```
$ curl --include -X DELETE http://localhost:3000/api/authors/$NEW_AUTHOR_ID -H 'Authorization: Bearer $ADMIN_TOKEN'
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
```

### 18. 200 - GET /api/stats for Alice

```
$ curl --include http://localhost:3000/api/stats -H 'Authorization: Bearer $ALICE_TOKEN'
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 111

{"total":5,"read":3,"unread":2,"averageRating":4.7,"byGenre":{"science":1,"fiction":1,"history":1,"fantasy":2}}
```

### 19. 200 - GET /api/stats for Bob (different result)

```
$ curl --include http://localhost:3000/api/stats -H 'Authorization: Bearer $BOB_TOKEN'
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 97

{"total":5,"read":2,"unread":3,"averageRating":4,"byGenre":{"fantasy":1,"fiction":3,"history":1}}
```

### 20. 204 - preflight (OPTIONS) for a call that carries the Authorization header: no token needed

```
$ curl --include -X OPTIONS http://localhost:3000/api/books -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization'
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Length: 0
```

### mongosh

Run inside the container with `docker compose exec mongo mongosh readinglist --eval "printjson(<command>)"`.

```text
> db.users.findOne({email:'alice@example.com'})
{
  _id: ObjectId('6b249c6bec50193918233c37'),
  email: 'alice@example.com',
  passwordHash: '$2b$12$JJVtKZycA2rCGh... (rest of the 60-character bcrypt hash omitted here)',
  role: 'user',
  createdAt: ISODate('2026-12-18T02:37:31.287Z'),
  updatedAt: ISODate('2026-12-18T02:37:31.287Z'),
  __v: 0
}
> db.books.findOne({title:'The Hobbit'})
{
  _id: ObjectId('6b249c6bec50193918233c3f'),
  title: 'The Hobbit',
  author: ObjectId('6b249c6bec50193918233c3a'),
  owner: ObjectId('6b249c6bec50193918233c37'),
  year: 1937,
  genre: 'fantasy',
  read: true,
  rating: 5,
  tags: [
    'adventure',
    'classic'
  ],
  createdAt: ISODate('2026-12-18T02:37:31.316Z'),
  updatedAt: ISODate('2026-12-18T02:37:31.316Z'),
  __v: 0
}
```

- **`db.users.findOne()`**: the document holds `email` (lower case), the **`passwordHash`** (a bcrypt hash: `$2b$12$` means algorithm 2b and cost 12, followed by the salt and the hash itself), `role` and the timestamps. There is **no `password` field**: the plain password is never stored. The hash was shortened in this README, and the API never returns it (`select: false` plus the `toJSON` transform).
- **`db.books.findOne()`**: the book stores **references**: `author` is the `ObjectId` of an author and `owner` is the `ObjectId` of the user who owns the book; the tags are embedded in the document.

### Preflight (`OPTIONS`) evidence

I did **not** capture the browser's Network tab; this is a written description backed by request 20 above, which sends exactly the headers a browser sends. When the client calls `GET /api/books` with an `Authorization: Bearer ...` header from `http://localhost:5173` to `http://localhost:3000`, the browser first sends an `OPTIONS /api/books` preflight request **without** the token and with `Origin: http://localhost:5173`, `Access-Control-Request-Method: GET` and `Access-Control-Request-Headers: authorization`. The server answers `204 No Content` with `Access-Control-Allow-Origin: http://localhost:5173`, `Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE` and `Access-Control-Allow-Headers: authorization`, which is what allows the real request (with the token) to be sent afterwards. This only works because `cors` is registered before `requireAuth`.

## 6. Reasoning Questions

**1. Order.** *Experiment:* on a scratch copy of `server.js` (port 3001, deleted afterwards) I registered `cors` **after** the `requireAuth` lines. The preflight `OPTIONS /api/books` with `Access-Control-Request-Headers: authorization` was answered `401 Unauthorized` with `WWW-Authenticate: Bearer` and **no** `Access-Control-Allow-*` headers at all, whereas the correct order answers `204` with them. A browser sends the preflight *first* and without a token, so the preflight is the first request that fails, and the browser then refuses to send the real request and reports a CORS error in the console. (I observed the server's side of this with curl; I did not look at a browser console for this experiment.) The cause is that `requireAuth` answered and ended the request before `cors` ever ran.

**2. Hashing.** SHA-256 is designed to be as fast as possible, so an attacker with a GPU can test billions of guesses per second; `bcrypt` is deliberately slow, adds a random salt per password (identical passwords give different hashes) and has a cost factor that can be raised over time. *Experiment (this computer, 3 runs each):* cost 10 took about 123 ms, cost 12 about 370 ms and cost 14 about 1.25 s per hash; each +1 doubles the time, so cost 14 makes every guess about 10 times more expensive for an attacker than cost 10. The same price is paid by my own login route on every login (and every registration), and a high cost would let someone slow the server down by sending many login attempts, so cost 12 (required by the assignment) is a compromise.

**3. Tampering.** *Experiment:* I changed `role` to `admin` in the payload of a valid token and kept the signature. `GET /api/me` answered **401** and `jwt.verify` threw `JsonWebTokenError: invalid signature`: the signature is an HMAC of header and payload made with the secret, so any change of the payload invalidates it and an attacker without the secret cannot compute a new one. `jwt.decode` on the same token happily returned `{"role":"admin", ...}` because it only decodes the base64 text and never checks a signature, so a decision based on `jwt.decode` would trust whatever the sender wrote. (A token with `alg: none` was also refused: `jwt signature is required`.)

**4. Status codes.**
- **401:** `GET /api/me` without a token. We do not know who is asking, so `403` would be wrong (that means "I know you, and no"), and `404` would be a lie because the route exists.
- **403:** a normal user deleting an author. The user is known and the route exists, so `401` would wrongly suggest that logging in again could help, and `404` would hide the real reason.
- **404:** Alice asking for Bob's book. A `403` would confirm that the book exists and belongs to someone else, which leaks information; a `401` would be wrong because Alice is authenticated.

**5. Login messages.** *Experiment:* a wrong password and an unknown email give the **same** `401`, the same body (`Invalid email or password.`) and the same `WWW-Authenticate: Bearer` header. Timing, 8 requests each: wrong password about 337 ms (min 310, max 357), unknown email about 336 ms (min 310, max 358), so the comparison against a dummy hash removed the difference (without it the unknown email would skip the 300 ms bcrypt step and answer much faster). What can still leak which emails exist: **registration** answers `409 An account with this email already exists`, which tells anyone that the email has an account; small timing or network differences could also still be measured with enough requests, and nothing limits how many attempts one person can make (rate limiting would be needed).

**6. Logout.** *Experiment:* after logging out in the client, the old token still worked with curl: `GET /api/me` with it returned **200**. Logout only deletes the token from the browser; a JWT is verified from its signature and expiry alone, and the server keeps no list of sessions, so it cannot know the token was "logged out". To really invalidate it the server would need state: a deny-list of revoked token ids (`jti`) or a "token version" stored on the user and checked by `requireAuth`, or very short-lived access tokens combined with refresh tokens that *can* be revoked.

**7. Token storage.** The token is stored in `localStorage` (under the key `reading-list-session`, together with the user object). Any JavaScript that runs on the page can read it, so a cross-site scripting (XSS) attack could steal it. An `httpOnly` cookie cannot be read by JavaScript, which protects against that theft, but the browser then sends it automatically with every request to the site, which brings **CSRF** (cross-site request forgery) and requires `SameSite`/CSRF protection and a CORS configuration with credentials.

## 7. Self-Study Notes

- **72 bytes.** bcrypt is built on the Blowfish key schedule, which takes at most 72 bytes of key, so everything after the 72nd byte is silently ignored: two different long passwords with the same first 72 bytes would produce the same result. The limit is in **bytes, not characters** (an emoji or an accented letter takes several bytes), so registration checks `Buffer.byteLength(password, "utf8") <= 72`, and login treats a longer password as invalid.
- **Same time for both login failures.** At start-up the server hashes a dummy password; when the email is unknown, `bcrypt.compare` is still run against that hash, so both failures cost one bcrypt comparison.
- **A strong secret.** `crypto.randomBytes(48).toString("hex")` gives 96 hexadecimal characters (384 random bits), far above the 32-character minimum the server enforces.
- **`jwt.verify`.** The option `algorithms: ["HS256"]` pins the accepted algorithm, which blocks `alg: none` and algorithm-confusion tricks. Errors: `TokenExpiredError` (has `expiredAt`), `NotBeforeError` and the base class `JsonWebTokenError` (bad signature, malformed token, missing signature). The first two are subclasses of the third, so `err instanceof jwt.JsonWebTokenError` catches all client-side failures, and anything else is passed on as a real error.
- **`WWW-Authenticate`.** A `401` response must say which authentication scheme is expected (HTTP specification, and RFC 6750 for bearer tokens): `WWW-Authenticate: Bearer`. It is sent on every `401` of this API and not on `403` or `404`.
- **An expired token for tests.** Sign a token with the real secret and a tiny `expiresIn` (1 second) and wait before using it.
- **Refresh tokens (explanation only).** The access token is kept short-lived (minutes) and is paired with a long-lived refresh token that is stored and can be revoked on the server. When the access token expires, the client sends the refresh token to get a new one without asking for the password again. This limits the damage if an access token is stolen and makes real logout possible, at the price of server-side state and more code.

## 8. Challenges

- The old unique index `{ title, author }` of Assignment 10 stayed in MongoDB and would have stopped two users from owning the same book. Declaring the new index in the schema was not enough, so the server now calls `Book.syncIndexes()` at start-up.
- Getting the order of the middleware right: `requireAuth` on prefixes, `cors` before it, public routes before it, and `requireRole` before `validateId`.
- Keeping `404` for other users' books by putting the owner into every query, including the statistics aggregation (`$match` as the first stage).
- Avoiding the login timing leak with a dummy hash, and thinking about passwords longer than 72 bytes.
- In the client, the first request after a page reload must already carry the token, and a `401` coming from the login request itself must not trigger the "session expired" logout (login and register are sent with `skipAuth`).
- The client was checked with `npm run lint`, `npm run build` and a headless Firefox screenshot of the login page (it renders). I did not click through the logged-in screens in a browser, so the login redirect, the expiry message and the admin-only buttons were verified by reading the code and by testing the API behind them with curl.
