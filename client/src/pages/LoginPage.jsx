import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../AuthContext'
import ErrorMessage from '../components/ErrorMessage'
import '../App.css'

function LoginPage() {
  const { user, login, register, notice, clearNotice } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Where the visitor wanted to go before being sent here
  const from = location.state?.from?.pathname ?? '/'

  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  if (user) {
    return <Navigate to={from} replace />
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      if (mode === 'login') {
        await login(email, password)
      } else {
        await register(email, password)
      }
      navigate(from, { replace: true })
    } catch (err) {
      setError(err)
      setSubmitting(false)
    }
  }

  function switchMode() {
    setMode(mode === 'login' ? 'register' : 'login')
    setError(null)
    clearNotice()
  }

  return (
    <main className="app auth-page">
      <h1>{mode === 'login' ? 'Log in' : 'Create an account'}</h1>

      {notice && <p className="notice">{notice}</p>}

      <form className="book-form" onSubmit={handleSubmit}>
        <input
          type="email"
          placeholder="Email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Password (at least 8 characters)"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <ErrorMessage error={error} />

        <button type="submit" disabled={submitting}>
          {submitting ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Register'}
        </button>
        <button type="button" onClick={switchMode} disabled={submitting}>
          {mode === 'login' ? 'I need an account' : 'I already have an account'}
        </button>
      </form>
    </main>
  )
}

export default LoginPage
