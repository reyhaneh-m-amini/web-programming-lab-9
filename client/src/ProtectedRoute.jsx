import { Navigate, useLocation } from 'react-router'
import { useAuth } from './AuthContext'

// Visitors without a session are sent to the login page, which sends them back afterwards.
// This is only a user-interface convenience: the real protection is on the server.
function ProtectedRoute({ children }) {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return children
}

export default ProtectedRoute
