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

## 4. Testing Evidence

### curl

All requests were sent to the running server after `npm run seed`. To keep the output short I removed the `Date`, `ETag`, `Connection`, `Keep-Alive` and `X-Powered-By` headers; everything else is as received.

### 1. 200 - list with two query parameters (genre + sort) and X-Total-Count

```
$ curl --include 'http://localhost:3000/api/books?genre=fantasy&sort=year&order=desc&limit=2'
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
X-Total-Count: 3
Content-Type: application/json; charset=utf-8
Content-Length: 739

[{"title":"The Silmarillion","author":{"name":"J.R.R. Tolkien","born":1892,"createdAt":"2026-12-18T02:30:51.892Z","updatedAt":"2026-12-18T02:30:51.892Z","id":"6b249adbe0b304a440008da7"},"year":1977,"genre":"fantasy","read":false,"rating":null,"tags":[],"createdAt":"2026-12-18T02:30:51.908Z","updatedAt":"2026-12-18T02:30:51.908Z","id":"6b249adbe0b304a440008dae"},{"title":"The Fellowship of the Ring","author":{"name":"J.R.R. Tolkien","born":1892,"createdAt":"2026-12-18T02:30:51.892Z","updatedAt":"2026-12-18T02:30:51.892Z","id":"6b249adbe0b304a440008da7"},"year":1954,"genre":"fantasy","read":true,"rating":4,"tags":["epic"],"createdAt":"2026-12-18T02:30:51.908Z","updatedAt":"2026-12-18T02:30:51.908Z","id":"6b249adbe0b304a440008dad"}]
```

### 2. 200 - one book, author populated

```
$ curl --include http://localhost:3000/api/books/6b249adbe0b304a440008dac
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 373

{"title":"The Hobbit","author":{"name":"J.R.R. Tolkien","born":1892,"createdAt":"2026-12-18T02:30:51.892Z","updatedAt":"2026-12-18T02:30:51.892Z","id":"6b249adbe0b304a440008da7"},"year":1937,"genre":"fantasy","read":true,"rating":5,"tags":["adventure","classic"],"createdAt":"2026-12-18T02:30:51.908Z","updatedAt":"2026-12-18T02:30:51.908Z","id":"6b249adbe0b304a440008dac"}
```

### 3. GET /api/stats before the change

```
$ curl --include http://localhost:3000/api/stats
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 111

{"total":8,"read":5,"unread":3,"averageRating":4.5,"byGenre":{"history":1,"fantasy":3,"fiction":3,"science":1}}
```

### 4. 201 - create a book (note the Location header)

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"The Lord of the Rings","author":"6b249adbe0b304a440008da7","year":1954,"genre":"fantasy","read":true,"rating":5,"tags":["Epic","Quest"]}'
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Location: /api/books/6b249adc8084e00026154d28
Content-Type: application/json; charset=utf-8
Content-Length: 377

{"title":"The Lord of the Rings","author":{"name":"J.R.R. Tolkien","born":1892,"createdAt":"2026-12-18T02:30:51.892Z","updatedAt":"2026-12-18T02:30:51.892Z","id":"6b249adbe0b304a440008da7"},"year":1954,"genre":"fantasy","read":true,"rating":5,"tags":["epic","quest"],"createdAt":"2026-12-18T02:30:52.344Z","updatedAt":"2026-12-18T02:30:52.344Z","id":"6b249adc8084e00026154d28"}
```

### 5. GET /api/stats after the change

```
$ curl --include http://localhost:3000/api/stats
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 111

{"total":9,"read":6,"unread":3,"averageRating":4.6,"byGenre":{"science":1,"fiction":3,"fantasy":4,"history":1}}
```

### 6. 400 - invalid body (details)

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"","author":"6b249adbe0b304a440008da8","year":3000,"genre":"poetry"}'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 175

{"error":"Validation failed.","details":["Title is required.","Year cannot be in the future.","Genre must be one of: fiction, non-fiction, science, history, fantasy, other."]}
```

### 7. 400 - rating sent for a book that is not read

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"Unread but rated","author":"6b249adbe0b304a440008da8","year":2000,"read":false,"rating":4}'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 92

{"error":"Validation failed.","details":["A book can only be rated when it has been read."]}
```

### 8. 400 - malformed id

```
$ curl --include http://localhost:3000/api/books/not-an-id
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 28

{"error":"Invalid book id."}
```

### 9. 404 - well-formed id that does not exist

```
$ curl --include http://localhost:3000/api/books/6b0000000000000000000000
HTTP/1.1 404 Not Found
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 27

{"error":"Book not found."}
```

### 10. 400 - author id that does not exist

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"Ghost","author":"6b0000000000000000000000","year":2000}'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 34

{"error":"author does not exist."}
```

### 11. 409 - duplicate book (same title in other case, same author)

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"the lord of the rings","author":"6b249adbe0b304a440008da7","year":1954}'
HTTP/1.1 409 Conflict
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 61

{"error":"A book with this title and author already exists."}
```

### 12. 409 - delete an author who still has books

```
$ curl --include -X DELETE http://localhost:3000/api/authors/6b249adbe0b304a440008da7
HTTP/1.1 409 Conflict
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 66

{"error":"This author still has 4 book(s) and cannot be deleted."}
```

### 13. 204 - delete a book

```
$ curl --include -X DELETE http://localhost:3000/api/books/6b249adc8084e00026154d28
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
```

### 14. 404 - the same delete repeated

```
$ curl --include -X DELETE http://localhost:3000/api/books/6b249adc8084e00026154d28
HTTP/1.1 404 Not Found
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 27

{"error":"Book not found."}
```

### 15. 400 - malformed JSON body

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title": '
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 43

{"error":"Malformed JSON in request body."}
```

### 16. 404 - unknown /api route

```
$ curl --include http://localhost:3000/api/shelves
HTTP/1.1 404 Not Found
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: Location,X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 21

{"error":"Not found"}
```

### mongosh

Run inside the container with `docker compose exec mongo mongosh readinglist --eval "printjson(<command>)"`.

```text
> db.books.findOne()
{
  _id: ObjectId('6b249adbe0b304a440008dae'),
  title: 'The Silmarillion',
  author: ObjectId('6b249adbe0b304a440008da7'),
  year: 1977,
  genre: 'fantasy',
  read: false,
  rating: null,
  tags: [],
  createdAt: ISODate('2026-12-18T02:30:51.908Z'),
  updatedAt: ISODate('2026-12-18T02:30:51.908Z'),
  __v: 0
}
> db.authors.findOne()
{
  _id: ObjectId('6b249adbe0b304a440008da7'),
  name: 'J.R.R. Tolkien',
  born: 1892,
  createdAt: ISODate('2026-12-18T02:30:51.892Z'),
  updatedAt: ISODate('2026-12-18T02:30:51.892Z'),
  __v: 0
}
> db.books.getIndexes()
[
  {
    v: 2,
    key: {
      _id: 1
    },
    name: '_id_'
  },
  {
    v: 2,
    key: {
      title: 1,
      author: 1
    },
    name: 'title_1_author_1',
    unique: true,
    collation: {
      locale: 'en',
      caseLevel: false,
      caseFirst: 'off',
      strength: 2,
      numericOrdering: false,
      alternate: 'non-ignorable',
      maxVariable: 'punct',
      normalization: false,
      backwards: false,
      version: '57.1'
    }
  }
]
```

- **`db.books.findOne()`**: the author is stored as a plain `ObjectId` **reference** (`author`), not as a copy of the author. The tags are stored inside the book document (embedded array). `__v` and `_id` exist in the database; the `toJSON` transform hides them in API answers.
- **`db.authors.findOne()`**: an ordinary document with `name`, `born` and the timestamps maintained by Mongoose.
- **`db.books.getIndexes()`**: besides the default `_id_` index, `title_1_author_1` is the **unique** index on `{ title, author }`. Its **collation** (`locale: 'en'`, `strength: 2`) makes the comparison of titles case-insensitive, which is why `the lord of the rings` was rejected as a duplicate of `The Lord of the Rings`.
