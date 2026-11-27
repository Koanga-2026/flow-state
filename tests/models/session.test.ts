import { test } from 'vitest'
import assert from 'node:assert/strict'
import { isNatureTheme } from '../../models/session'

test('every theme but lofi plays a nature sound', () => {
  assert.deepEqual(
    ['lofi', 'forest', 'ocean', 'dusk', 'space', 'toString'].map(isNatureTheme),
    [false, true, true, true, false, false],
  )
})
