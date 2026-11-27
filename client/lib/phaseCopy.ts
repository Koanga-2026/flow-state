// Pseudocode:
//   getPhaseCopy(session)
//     ready  -> "A moment well spent" words + BREAK caption
//     break  -> "Room to reset" words + BREAK caption
//     focus  -> "Time to focus" words (or "Take your time" when paused)
//               + FOCUS caption
//     caption also shows the interval number, e.g. INTERVAL 02
//     focus uses the next interval; break belongs to the interval just completed
//   getPhaseName(session) -> 'Focus', 'Breathe' or 'Ready' for the tab title

import type { ActiveSession } from '../../models/activeSession'

export interface PhaseCopy {
  label: string
  title: string
  subtitle: string
  caption: string
}

// The words shown on the timer screen for each phase
export function getPhaseCopy(session: ActiveSession): PhaseCopy {
  const interval = String(
    session.phase === 'focus'
      ? session.intervals + 1
      : Math.max(1, session.intervals),
  ).padStart(2, '0')

  if (session.phase === 'ready') {
    return {
      label: 'A MOMENT WELL SPENT',
      title: 'Ready when you are.',
      subtitle: 'Begin another interval, or carry this calm into your day.',
      caption: `BREAK / INTERVAL ${interval}`,
    }
  }
  if (session.phase === 'break') {
    return {
      label: 'ROOM TO RESET',
      title: 'Let your mind wander.',
      subtitle: 'Soften your shoulders. Unclench your jaw. Breathe.',
      caption: `BREAK / INTERVAL ${interval}`,
    }
  }
  return {
    label: session.paused ? 'TAKE YOUR TIME' : 'TIME TO FOCUS',
    title: session.paused ? 'A moment of stillness.' : 'Just this moment.',
    subtitle: 'You don’t have to do everything. Just the next thing.',
    caption: `FOCUS / INTERVAL ${interval}`,
  }
}

// Short phase name for the browser tab title
export function getPhaseName(session: ActiveSession): string {
  if (session.phase === 'break') return 'Breathe'
  if (session.phase === 'ready') return 'Ready'
  return 'Focus'
}
