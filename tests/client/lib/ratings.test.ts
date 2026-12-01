import { expect, it } from 'vitest'
import { RATINGS, ratingWord } from '../../../client/lib/ratings'

it('uses the same word as the button for each rating', () => {
  for (const { value, label } of RATINGS) expect(ratingWord(value)).toBe(label)
})

it.each([
  [1.4, 'Rough'],
  [3.4, 'Okay'],
  [3.5, 'Good'],
  [4.5, 'Great'],
])('gives an average of %d the nearest word', (average, word) => {
  expect(ratingWord(average)).toBe(word)
})
