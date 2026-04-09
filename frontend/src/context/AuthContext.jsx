/**
 * context/AuthContext.jsx
 * -----------------------
 * Provides authentication state to the entire app via React Context.
 *
 * What it manages:
 *  - `user`        — the logged-in user object (or null)
 *  - `isLoading`   — true while checking if the user is already logged in
 *  - `login()`     — stores tokens, sets user state
 *  - `logout()`    — clears tokens, resets state
 *
 * On app load, it checks localStorage for existing tokens and fetches
 * the user profile, so you stay logged in across page refreshes.
 */

import { createContext, useContext, useState, useEffect } from 'react'
import { authApi } from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)  // True until we know auth state

  // On mount: check if tokens exist and load user profile
  useEffect(() => {
    const token = localStorage.getItem('access_token')
    if (!token) {
      setIsLoading(false)
      return
    }

    authApi.me()
      .then(({ data }) => setUser(data))
      .catch(() => {
        // Token is invalid or expired — clear it
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
      })
      .finally(() => setIsLoading(false))
  }, [])

  const login = (tokens, userData) => {
    localStorage.setItem('access_token', tokens.access_token)
    localStorage.setItem('refresh_token', tokens.refresh_token)
    setUser(userData)
  }

  const logout = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

// Custom hook — cleaner than useContext(AuthContext) at every call site
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}