/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { login as apiLogin, register as apiRegister } from './api/auth'
import { setToken, setUnauthorizedHandler } from './api/request'
import { clearSession, loadSession, saveSession } from './session'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // The session survives a page reload because it is read back from localStorage
  const [session, setSession] = useState(() => loadSession())
  const [notice, setNotice] = useState('')

  const logout = useCallback(() => {
    clearSession()
    setToken(null)
    setSession(null)
  }, [])

  // The API answered 401 to a request that carried a token: the session is no longer valid
  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout()
      setNotice('Your session has expired. Please log in again.')
    })
    return () => setUnauthorizedHandler(null)
  }, [logout])

  const login = useCallback(async (email, password) => {
    const { token, user } = await apiLogin(email, password)
    saveSession(token, user)
    setToken(token)
    setSession({ token, user })
    setNotice('')
  }, [])

  const register = useCallback(
    async (email, password) => {
      await apiRegister(email, password)
      await login(email, password)
    },
    [login]
  )

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      notice,
      clearNotice: () => setNotice(''),
      login,
      register,
      logout
    }),
    [session, notice, login, register, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === null) {
    throw new Error('useAuth must be used inside an <AuthProvider>')
  }
  return context
}
