import type { Session } from '../../models/session'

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

export function visibleSessions(
  sessions: Session[],
  activeId?: number,
): Session[] {
  return sessions
    .filter((session) => !isAbandoned(session, activeId))
    .slice(0, 5)
}
