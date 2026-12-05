# Web Programming Assignment 9 - Reading List

## 1. How to Run the Project

First, install the packages for the server:

```bash
cd server
npm install
```

To start the server:

```bash
npm run dev
```

The server runs at:

`http://localhost:3000`

Open another terminal and install the client packages:

```bash
cd client
npm install
```

To start the React application:

```bash
npm run dev
```

The client runs at:

`http://localhost:5173`

## 2. File Organization

```text
assignment9/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   │   └── books.js
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── booksStore.js
│   ├── server.js
│   ├── validate.js
│   └── package.json
│
└── .gitignore
```

- `server.js` contains the Express server and API routes.
- `booksStore.js` stores the books and handles the book operations.
- `validate.js` checks the book data.
- `App.jsx` contains the main React application.
- `books.js` handles the API requests using Fetch.
- `App.css` contains the application styles.
- `.env.example` shows the client environment variable.

## 3. cURL Tests

I used cURL to test the API routes and check their responses.

### Test 1: Get Books with Filters

```bash
curl --include "http://localhost:3000/api/books?genre=fantasy&read=true"
```

Expected status: `200 OK`

This returns books with the fantasy genre that are already read.

### Test 2: Get One Book

```bash
curl --include http://localhost:3000/api/books/1
```

Expected status: `200 OK`

This returns the book with ID 1.

### Test 3: Add a New Book

```bash
curl --include -X POST http://localhost:3000/api/books \
-H "Content-Type: application/json" \
-d '{"title":"Dune","author":"Frank Herbert","year":1965,"genre":"science","read":false}'
```

Expected status: `201 Created`

The server creates a new book and returns its Location header.

### Test 4: Invalid Book Data

```bash
curl --include -X POST http://localhost:3000/api/books \
-H "Content-Type: application/json" \
-d '{"title":"","author":"Test","year":2020,"genre":"fiction","read":false}'
```

Expected status: `400 Bad Request`

The title is empty, so the server rejects the book.

### Test 5: Repeated Query Parameter

```bash
curl --include "http://localhost:3000/api/books?genre=fantasy&genre=fiction"
```

Expected status: `400 Bad Request`

The server does not accept repeated query parameters.

### Test 6: Book Not Found

```bash
curl --include http://localhost:3000/api/books/999
```

Expected status: `404 Not Found`

There is no book with this ID.

### Test 7: Duplicate Book

```bash
curl --include -X POST http://localhost:3000/api/books \
-H "Content-Type: application/json" \
-d '{"title":"The Hobbit","author":"J.R.R. Tolkien","year":1937,"genre":"fantasy","read":true,"rating":5}'
```

Expected status: `409 Conflict`

The server does not allow a book with the same title and author.

### Test 8: PUT Request

```bash
curl --include -X PUT http://localhost:3000/api/books/1 \
-H "Content-Type: application/json" \
-d '{"title":"The Hobbit","author":"J.R.R. Tolkien","year":1937,"genre":"fantasy","read":true,"rating":4}'
```

Expected status: `200 OK`

PUT replaces the complete book information.

### Test 9: PATCH Request

```bash
curl --include -X PATCH http://localhost:3000/api/books/1 \
-H "Content-Type: application/json" \
-d '{"rating":5}'
```

Expected status: `200 OK`

PATCH changes only the rating and keeps the other book information.

### Test 10: Get Statistics Before Changing a Book

```bash
curl --include http://localhost:3000/api/stats
```

Expected status: `200 OK`

This returns the total number of books, read and unread books, average rating and books by genre.

### Test 11: Delete a Book

```bash
curl --include -X DELETE http://localhost:3000/api/books/6
```

Expected status: `204 No Content`

The book is deleted successfully.

### Test 12: Delete the Same Book Again

```bash
curl --include -X DELETE http://localhost:3000/api/books/6
```

Expected status: `404 Not Found`

The book was already deleted.

### Test 13: Get Statistics After Changing a Book

```bash
curl --include http://localhost:3000/api/stats
```

Expected status: `200 OK`

The statistics are calculated again after the book changes.

## 4. CORS and Network Tab

I also checked the Network tab in the browser developer tools.

When sending a request with JSON data, the browser sends an OPTIONS preflight request first. The server responds with CORS headers to allow requests from the client origin.

The allowed client origin is:

`http://localhost:5173`

The actual request is sent after the preflight request is successful.

## 5. Reasoning Questions

### 1. Why is ID in the route path but genre and sort are query parameters?

ID identifies one specific book, so it is part of the route path. Genre and sort are used to filter or organize the list, so they are query parameters. If ID was a query parameter, it would be used like a filter instead of identifying one resource directly.

### 2. What happens if express.json() is moved below the routes?

The routes will run before the JSON middleware. Because of this, `req.body` will not contain the parsed JSON data. The POST request will not work correctly and the server may return an error instead of creating the book.

### 3. What happens if return is removed before an early 404 response?

The route continues running after sending the 404 response. It may try to send another response, which causes a headers already sent error. Using return stops the function after sending the response.

### 4. What is the difference between PUT and PATCH?

PUT replaces the complete book information. PATCH only changes the fields sent in the request. For example, PUT needs all the book fields, but PATCH can change only the rating.

### 5. What happens if CLIENT_ORIGIN is incorrect?

The browser shows a CORS error because the server does not allow the actual client origin. The request may be blocked by the browser. cURL can still work because it does not enforce browser CORS rules.

### 6. Why should the server validate data even if the client checks it?

Client-side validation helps users enter correct information, but it can be bypassed. Someone can send requests directly to the API without using the React application. The server must also check the data before saving it.

### 7. What happens to the books after restarting the server?

The books return to their initial seed data because they are stored in memory. The changes are not saved permanently. To keep the data after restarting, the project would need a database or another persistent storage method.

## 6. Self-Study Notes

### URLSearchParams

I used `URLSearchParams` to create query strings for filtering and sorting books. It makes adding query parameters easier.

### localeCompare()

I used `localeCompare()` to sort book titles and authors alphabetically.

### import.meta.env

I used `import.meta.env.VITE_API_URL` to get the API URL from the environment file. Vite variables that are available in the client need the `VITE_` prefix.

### 204 No Content

The DELETE route returns status 204 when a book is deleted. It means the request was successful but there is no response body.

### AbortError

I used AbortController to cancel old fetch requests when the filters change. This prevents an older request from updating the page after a newer request.

## 7. Challenges

I had some problems with connecting the React application to the Express server and handling the different API requests. Understanding the difference between PUT and PATCH and managing the book list after each change was also a challenge.