// Pseudocode:
//   the words for each rating, from bad (1) to good (5)
//   ratingWord -> the word nearest to an average, e.g. 3.7 -> 'Good'

export const RATINGS = [
  { value: 1, label: 'Rough' },
  { value: 2, label: 'Restless' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' },
]

export function ratingWord(average: number): string {
  const nearest = Math.round(average)
  return RATINGS.find(({ value }) => value === nearest)?.label ?? ''
}
