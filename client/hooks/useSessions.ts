// Pseudocode:
//   fetch the session log with React Query under the key ['sessions']
//   -> React Query caches it, and refetches when a mutation marks it stale
//   -> components get { data, isPending, isError } back

import { useQuery } from '@tanstack/react-query'
import { getSessions } from '../apis/sessions'

export const SESSIONS_KEY = ['sessions']

// The session log, cached and shared by every component that needs it
export default function useSessions() {
  return useQuery({ queryKey: SESSIONS_KEY, queryFn: getSessions })
}
