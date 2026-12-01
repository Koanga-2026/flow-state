// Pseudocode:
//   lofi -> no nature sound, nothing to fetch
//   any other theme -> fetch its nature sound's link as soon as the theme is
//   picked, so it is ready before "Begin focus" is clicked (browsers only
//   let audio start inside the click, so there is no time to fetch then)
//   -> keep the link for the whole visit; undefined until it arrives

import { queryOptions, useQuery } from '@tanstack/react-query'
import { isNatureTheme } from '../../models/session'
import type { Theme } from '../../models/session'
import { getAmbienceUrl } from '../apis/ambience'

// Shared, so the Flows page can fetch a flow's sound before it is used
export function ambienceQuery(theme: Theme) {
  return queryOptions({
    queryKey: ['ambience', theme],
    queryFn: () => (isNatureTheme(theme) ? getAmbienceUrl(theme) : ''),
    enabled: isNatureTheme(theme),
    staleTime: Infinity,
    retry: 1,
  })
}

export default function useAmbience(theme: Theme): string | undefined {
  const { data } = useQuery(ambienceQuery(theme))
  return data || undefined
}
