const API_URL = import.meta.env.VITE_API_URL;

async function request(url, options = {}) {
  const response = await fetch(`${API_URL}${url}`, {
    ...options,
    headers: {
      ...(options.body && { "Content-Type": "application/json" }),
      ...options.headers
    }
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong.");
  }

  return data;
}

export function getBooks(params = {}, signal) {
  const query = new URLSearchParams(params);
  return request(`/api/books?${query.toString()}`, { signal });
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
