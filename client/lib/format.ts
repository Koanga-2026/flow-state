// Pseudocode:
//   small display helpers, each takes a value and returns text or a number:
//     capitalise        'forest' -> 'Forest'
//     formatTime        seconds -> 'MM:SS'
//     wholeMinutes      seconds -> whole minutes (rounded down)
//     formatStartedAt   ISO date -> 'Nov 25, 4:00 PM' (viewer's time zone)
//     formatStartTime   ISO date -> '4:00 PM', for rows under a day heading
//     pluraliseIntervals 1 -> '1 completed interval', 2 -> '2 ... intervals'
//     formatDuration    seconds -> '45 min' or '6.5 h'
//     formatShortLength seconds -> '6 sec' under a minute, else '25 min'
//     pluraliseDays     1 -> '1 day', 5 -> '5 days'
//     pluraliseRatings  1 -> '1 rating', 5 -> '5 ratings'

// 'forest' -> 'Forest'
export function capitalise(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1)
}

// 61 seconds -> '01:01'. Rounds up so the timer shows 00:01, not 00:00,
// during the last second.
export function formatTime(seconds: number): string {
  const rounded = Math.ceil(seconds)
  const minutes = String(Math.floor(rounded / 60)).padStart(2, '0')
  const remainder = String(rounded % 60).padStart(2, '0')
  return `${minutes}:${remainder}`
}

// 3599 seconds -> 59
export function wholeMinutes(seconds: number): number {
  return Math.floor(seconds / 60)
}

// Made once: it is slow to make, and History formats hundreds of dates
const STARTED_AT = new Intl.DateTimeFormat([], {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

// '2026-11-25T03:00:00.000Z' -> 'Nov 25, 4:00 PM' in the viewer's time zone
export function formatStartedAt(isoDate: string): string {
  const date = new Date(isoDate)
  // As toLocaleString did, rather than throwing
  if (Number.isNaN(date.getTime())) return 'Invalid Date'
  return STARTED_AT.format(date)
}

const START_TIME = new Intl.DateTimeFormat([], {
  hour: 'numeric',
  minute: '2-digit',
})

// '2026-11-25T03:00:00.000Z' -> '4:00 PM' in the viewer's time zone
export function formatStartTime(isoDate: string): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return 'Invalid Date'
  return START_TIME.format(date)
}

// 1 -> '1 completed interval', 2 -> '2 completed intervals'
export function pluraliseIntervals(count: number): string {
  return `${count} completed interval${count === 1 ? '' : 's'}`
}

// 2700 seconds -> '45 min', 23400 seconds -> '6.5 h'
export function formatDuration(seconds: number): string {
  if (seconds < 3600) return `${wholeMinutes(seconds)} min`
  const hours = Math.round(seconds / 360) / 10
  return `${hours} h`
}

// 6 -> '6 sec', 1530 -> '25 min'. Seconds under a minute, so a quick
// demo session does not read as '0 min'
export function formatShortLength(seconds: number): string {
  if (seconds > 0 && seconds < 60) return `${Math.round(seconds)} sec`
  return `${wholeMinutes(seconds)} min`
}

// 1 -> '1 day', 5 -> '5 days'
export function pluraliseDays(count: number): string {
  return `${count} day${count === 1 ? '' : 's'}`
}

// 1 -> '1 rating', 5 -> '5 ratings'
export function pluraliseRatings(count: number): string {
  return `${count} rating${count === 1 ? '' : 's'}`
}
