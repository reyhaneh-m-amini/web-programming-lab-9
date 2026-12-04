import { request, requestWithHeaders } from "./request.js";

// Resolves to { books, total }; total comes from the X-Total-Count header
export async function getBooks(params = {}, signal) {
  const query = new URLSearchParams(params);
  const { data, headers } = await requestWithHeaders(`/api/books?${query.toString()}`, { signal });
  return { books: data, total: Number(headers.get("X-Total-Count")) };
}

export function getBook(id) {
  return request(`/api/books/${id}`);
}

export function addBook(book) {
  return request("/api/books", {
    method: "POST",
    body: JSON.stringify(book)
  });
}

export function replaceBook(id, book) {
  return request(`/api/books/${id}`, {
    method: "PUT",
    body: JSON.stringify(book)
  });
}

export function updateBook(id, changes) {
  return request(`/api/books/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes)
  });
}

export function deleteBook(id) {
  return request(`/api/books/${id}`, {
    method: "DELETE"
  });
}

export function getStats() {
  return request("/api/stats");
}
