// Pseudocode:
//   getPhaseCopy(session)
//     ready  -> "Well done." words + break caption
//     break  -> "Room to reset" words + break caption
//     focus  -> "Time to focus" words (or "Take your time" when paused)
//               + numbered interval caption, marked when paused
//     every caption names the interval, e.g. "Break · Interval 02"
//     break belongs to the interval just completed
//   getPhaseName(session) -> 'Focus', 'Breathe' or 'Ready' for the tab title

import type { ActiveSession } from '../../models/activeSession'

export interface PhaseCopy {
  label?: string
  title: string
  subtitle: string
  caption: string
}

// The words shown on the timer screen for each phase
export function getPhaseCopy(session: ActiveSession): PhaseCopy {
  const interval = String(
    Math.max(1, session.intervals + (session.phase === 'focus' ? 1 : 0)),
  ).padStart(2, '0')

  if (session.phase === 'ready') {
    return {
      title: 'Well done.',
      subtitle: 'Begin another interval, or carry this calm into your day.',
      caption: `Break · Interval ${interval}`,
    }
  }
  if (session.phase === 'break') {
    return {
      label: 'ROOM TO RESET',
      title: 'Let your mind wander.',
      subtitle: 'Soften your shoulders. Unclench your jaw. Breathe.',
      caption: `Break · Interval ${interval}`,
    }
  }
  return {
    label: session.paused ? 'TAKE YOUR TIME' : 'TIME TO FOCUS',
    title: session.paused ? 'A moment of stillness.' : 'Just this moment.',
    subtitle: 'You don’t have to do everything. Just the next thing.',
    caption: session.paused
      ? `Interval ${interval} · Paused`
      : `Interval ${interval}`,
  }
}

// Short phase name for the browser tab title
export function getPhaseName(session: ActiveSession): string {
  if (session.phase === 'break') return 'Breathe'
  if (session.phase === 'ready') return 'Ready'
  return 'Focus'
}
