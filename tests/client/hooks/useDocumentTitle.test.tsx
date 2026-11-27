// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { ActiveSession } from '../../../models/activeSession'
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
        useDocumentTitle(session, 30_000),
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
