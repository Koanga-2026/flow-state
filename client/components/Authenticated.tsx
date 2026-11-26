// Pseudocode:
//   ask Auth0 whether the current user is signed in
//   IfAuthenticated    -> render its children only when signed in
//   IfNotAuthenticated -> render its children only when signed out

import { useAuth0 } from '@auth0/auth0-react'
import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
}

function useIsAuthenticated() {
  const { isAuthenticated } = useAuth0()
  return isAuthenticated
}

export function IfAuthenticated({ children }: Props) {
  return useIsAuthenticated() ? <>{children}</> : null
}

export function IfNotAuthenticated({ children }: Props) {
  return !useIsAuthenticated() ? <>{children}</> : null
}
