const API_URL = import.meta.env.VITE_API_URL;

// Error thrown for every failed request. `details` holds the per-field messages
// of a 400 validation response.
export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

// Sends the request and returns { data, headers }. 204 answers have no body.
export async function requestWithHeaders(url, options = {}) {
  const response = await fetch(`${API_URL}${url}`, {
    ...options,
    headers: {
      ...(options.body && { "Content-Type": "application/json" }),
      ...options.headers
    }
  });

  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      data?.error || "Something went wrong.",
      response.status,
      Array.isArray(data?.details) ? data.details : []
    );
  }

  return { data, headers: response.headers };
}

export async function request(url, options) {
  const { data } = await requestWithHeaders(url, options);
  return data;
}
