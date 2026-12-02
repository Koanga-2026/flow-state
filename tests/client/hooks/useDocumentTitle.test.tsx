// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { ActiveSession } from '../../../models/activeSession'
import type { Page } from '../../../client/hooks/useDocumentTitle'
import useDocumentTitle from '../../../client/hooks/useDocumentTitle'
import { startSession } from '../../../client/lib/timer'

// Pseudocode:
//   start a timer -> tab text shows remaining time and icon shows progress
//   pause -> show the pause mark; finish -> restore the home title and icon
it('keeps the tab countdown and favicon in step with the session', () => {
  const icon = document.createElement('link')
  icon.id = 'favicon'
  icon.rel = 'icon'
  document.head.append(icon)
  try {
    const session = startSession(1, 1, 1, 0)
    const { rerender } = renderHook(
      ({ session }: { session: ActiveSession | null }) =>
        useDocumentTitle(session, 30_000, 'home'),
      { initialProps: { session: session as ActiveSession | null } },
    )
    expect(document.title).toBe('00:30 · Focus — Flowstate')
    expect(decodeURIComponent(icon.href)).toContain('stroke-dasharray="50 100"')
    rerender({ session: { ...session, paused: true, remaining: 30 } })
    expect(decodeURIComponent(icon.href)).toContain('M13 12v8m6-8v8')
    rerender({ session: null })
    expect(document.title).toBe('Flowstate — Room to focus')
    expect(icon.getAttribute('href')).toBe('/favicon.svg')
  } finally {
    icon.remove()
  }
})

it('names the page in the tab, unless a session is running', () => {
  interface TitleProps {
    session: ActiveSession | null
    page: Page
  }
  const { rerender } = renderHook(
    ({ session, page }: TitleProps) => useDocumentTitle(session, 30_000, page),
    { initialProps: { session: null, page: 'history' } as TitleProps },
  )
  expect(document.title).toBe('History — Flowstate')
  rerender({ session: null, page: 'rhythm' })
  expect(document.title).toBe('Insights — Flowstate')
  rerender({ session: startSession(1, 1, 1, 0), page: 'rhythm' })
  expect(document.title).toBe('00:30 · Focus — Flowstate')
})

it.each([
  ['focus', 'Focus'],
  ['break', 'Breathe'],
] as const)('names the %s phase in the tab', (phase, name) => {
  const session: ActiveSession = {
    ...startSession(1, 1, 1, 0),
    phase,
    deadline: 30_000,
  }
  renderHook(() => useDocumentTitle(session, 0, 'home'))

  expect(document.title).toMatch(new RegExp(` · ${name} — Flowstate$`))
})

// The clock can tick just before a session starts, so the time left
// briefly reads longer than the session itself
it('never shows more time than the session is long', () => {
  renderHook(() => useDocumentTitle(startSession(1, 1, 1, 500), 0, 'home'))
  expect(document.title).toBe('01:00 · Focus — Flowstate')
})

it('invites the next interval instead of showing 00:00 once the break ends', () => {
  const session: ActiveSession = {
    ...startSession(1, 1, 1, 0),
    phase: 'ready',
    deadline: 0,
  }
  renderHook(() => useDocumentTitle(session, 1_000, 'home'))

  expect(document.title).toBe('Ready when you are — Flowstate')
})
