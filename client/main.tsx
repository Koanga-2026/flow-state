// Pseudocode:
//   create one React Query client for the whole app
//   -> find the #root element in index.html
//   -> render <App /> inside the QueryClientProvider
//   -> load the global styles

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/main.css'

const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>,
)
