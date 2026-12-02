// Group saved flows by the viewer's local start date, newest first, and name
// each one: its flow's name, or its theme's.
import type { Session } from '../../models/session'
import { capitalise } from './format'

// 'My beach' for a flow's session, 'Forest focus' for the rest
export function sessionName(session: Session): string {
  return session.flow_name ?? `${capitalise(session.theme)} focus`
}

// A session is created as soon as Begin is pressed. If the tab is closed
// before any focus time is saved, it would sit in the log as a 0-minute
// "Unfinished" row forever.
//
// Pseudocode: keep a session if it is finished, OR has some focus time,
//             OR is the one running right now
export function isAbandoned(session: Session, activeId?: number): boolean {
  return (
    session.ended_at === null &&
    session.total_focus_seconds === 0 &&
    session.id !== activeId
  )
}

interface HistoryDay {
  date: Date
  sessions: Session[]
}

export function sessionsByDay(
  sessions: Session[],
  activeId?: number,
): HistoryDay[] {
  const ordered = sessions
    .filter((session) => !isAbandoned(session, activeId))
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
  const days = new Map<string, HistoryDay>()
  for (const session of ordered) {
    const date = new Date(session.started_at)
    const key = date.toDateString()
    const day = days.get(key)
    if (day) day.sessions.push(session)
    else days.set(key, { date, sessions: [session] })
  }
  return Array.from(days.values())
}
