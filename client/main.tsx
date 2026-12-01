// Pseudocode:
//   create one React Query client for the whole app
//   -> find the #root element in index.html
//   -> render <App /> inside the QueryClientProvider
//   -> load the global styles

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRoot } from 'react-dom/client'
import { Auth0Provider } from '@auth0/auth0-react'
import App from './App'
import './styles/main.css'
import './styles/workspace.css'
import './styles/buttons.css'

const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <Auth0Provider
    domain={import.meta.env.VITE_AUTH0_DOMAIN}
    clientId={import.meta.env.VITE_AUTH0_CLIENT_ID}
    // Keep people signed in after a refresh, even in Safari and Brave,
    // which block the cookie Auth0 would otherwise rely on
    useRefreshTokens
    cacheLocation="localstorage"
    authorizationParams={{
      redirect_uri: window.location.origin,
      audience: import.meta.env.VITE_AUTH0_AUDIENCE,
    }}
  >
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </Auth0Provider>,
)
