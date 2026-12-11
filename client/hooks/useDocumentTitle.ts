// Pseudocode:
//   whenever the session or the time changes
//     no session -> tab title for the page, e.g. "History — Flowstate"
//     session    -> tab title "<time left> · <phase> — Flowstate"
//     break over -> no countdown left, so "Ready when you are — Flowstate"
//   update an SVG favicon progress ring once per remaining second
//   show a pause mark while paused; restore the brand favicon on the home screen

import { useEffect } from 'react'
import type { ActiveSession } from '../../models/activeSession'
import { formatTime } from '../lib/format'
import { getPhaseName } from '../lib/phaseCopy'
import { remainingSeconds } from '../lib/timer'

const PAGE_TITLES = {
  home: 'Flowstate — Room to focus',
  flows: 'Flows — Flowstate',
  history: 'History — Flowstate',
  rhythm: 'Insights — Flowstate',
  profile: 'Profile — Flowstate',
}

export type Page = keyof typeof PAGE_TITLES

// Shows the countdown in the browser tab, e.g. "24:59 · Focus — Flowstate"
export default function useDocumentTitle(
  session: ActiveSession | null,
  now: number,
  page: Page,
) {
  const phase = session?.phase
  const phaseName = session ? getPhaseName(session) : null
  const paused = session?.paused
  const duration = session
    ? (phase === 'focus' ? session.focus : session.rest) * 60
    : 1
  // Capped like the timer screen: a clock tick from just before the
  // session started would otherwise show e.g. 01:01 for a 1-minute session
  const seconds = session
    ? Math.ceil(Math.min(duration, remainingSeconds(session, now)))
    : 0
  useEffect(() => {
    document.title =
      phase === 'ready'
        ? 'Ready when you are — Flowstate'
        : phaseName
          ? `${formatTime(seconds)} · ${phaseName} — Flowstate`
          : PAGE_TITLES[page]
    const favicon = document.querySelector<HTMLLinkElement>('#favicon')
    if (!favicon) return
    if (!phase) {
      favicon.href = '/favicon.svg'
      return
    }
    const fraction = Math.max(0, Math.min(1, seconds / duration))
    const mark =
      phase === 'ready'
        ? '<path d="m10 16 4 4 8-9" fill="none" stroke="#d6e7ac" stroke-width="3"/>'
        : paused
          ? '<path d="M13 12v8m6-8v8" stroke="#d6e7ac" stroke-width="3"/>'
          : '<circle cx="16" cy="16" r="3" fill="#d6e7ac"/>'
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#101e1d"/><circle cx="16" cy="16" r="11" fill="none" stroke="#52645b" stroke-width="3"/><circle cx="16" cy="16" r="11" fill="none" stroke="#d6e7ac" stroke-width="3" pathLength="100" stroke-dasharray="${fraction * 100} 100" transform="rotate(-90 16 16)"/>${mark}</svg>`
    favicon.href = `data:image/svg+xml,${encodeURIComponent(svg)}`
  }, [seconds, phase, phaseName, paused, duration, page])
}
