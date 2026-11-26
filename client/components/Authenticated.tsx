// Pseudocode:
//   ask Auth0 whether the current user is signed in
//   IfAuthenticated    -> render its children only when signed in
//   IfNotAuthenticated -> render its children only when signed out

import { useAuth0 } from '@auth0/auth0-react'

const useIsAuthenticated = () => {
  const { isAuthenticated } = useAuth0()
  return isAuthenticated
}

interface Props {
  children: React.ReactNode
}

export function IfAuthenticated(props: Props) {
  const { children } = props
  return useIsAuthenticated() ? <>{children}</> : null
}

export function IfNotAuthenticated(props: Props) {
  const { children } = props
  return !useIsAuthenticated() ? <>{children}</> : null
}
