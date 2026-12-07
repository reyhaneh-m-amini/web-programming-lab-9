import { request } from "./request.js";

export function getAuthors(signal) {
  return request("/api/authors", { signal });
}

export function addAuthor(author) {
  return request("/api/authors", {
    method: "POST",
    body: JSON.stringify(author)
  });
}

export function deleteAuthor(id) {
  return request(`/api/authors/${id}`, {
    method: "DELETE"
  });
}

export function updateAuthor(id, changes) {
  return request(`/api/authors/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(changes)
  })
}
