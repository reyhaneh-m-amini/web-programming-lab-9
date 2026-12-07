import { loadSession } from '../session'

const API_URL = import.meta.env.VITE_API_URL

// The token is read from storage when this module loads, so a reloaded page already sends it
// with its very first request. AuthContext keeps it up to date with setToken afterwards.
let token = loadSession()?.token ?? null
let onUnauthorized = null

export function setToken(newToken) {
  token = newToken
}

// Called when the API answers 401 to a request that carried a token (expired or invalid session)
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

// Error thrown for every failed request. `details` holds the per-field messages
// of a 400 validation response.
export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

// Sends the request and returns { data, headers }. 204 answers have no body.
// `skipAuth` is for login and register, which must not send an old token.
export async function requestWithHeaders(url, { skipAuth = false, ...options } = {}) {
  const sentToken = !skipAuth && token ? token : null

  const response = await fetch(`${API_URL}${url}`, {
    ...options,
    headers: {
      ...(options.body && { 'Content-Type': 'application/json' }),
      ...(sentToken && { Authorization: `Bearer ${sentToken}` }),
      ...options.headers
    }
  })

  const data = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && sentToken && onUnauthorized) {
      onUnauthorized()
    }

    throw new ApiError(
      data?.error || 'Something went wrong.',
      response.status,
      Array.isArray(data?.details) ? data.details : []
    )
  }

  return { data, headers: response.headers }
}

export async function request(url, options) {
  const { data } = await requestWithHeaders(url, options)
  return data
}
