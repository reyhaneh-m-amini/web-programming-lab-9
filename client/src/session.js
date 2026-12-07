const SESSION_KEY = 'reading-list-session'

// Only the token and the user object are stored. Never the password.
export function loadSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY))
    if (typeof session?.token === 'string' && session.user && typeof session.user === 'object') {
      return { token: session.token, user: session.user }
    }
  } catch {
    // missing or corrupted value: behave as signed out
  }
  return null
}

export function saveSession(token, user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ token, user }))
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY)
}
