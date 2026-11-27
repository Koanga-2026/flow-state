// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SCENES } from '../../../client/lib/scenes'
import { moonPath } from '../../../client/lib/scenes/canvas'
import type { NatureTheme } from '../../../models/session'
import type { DrawCall } from '../../helpers/fakeCanvas'
import { fakeContext, numbersIn, stubCanvas } from '../../helpers/fakeCanvas'

afterEach(() => {
  vi.restoreAllMocks()
})

const THEMES: NatureTheme[] = ['forest', 'ocean', 'dusk']
// A laptop, a phone held upright, and a tiny window
const SIZES: [number, number, number][] = [
  [1440, 810, 2],
  [390, 844, 3],
  [200, 120, 1],
]

describe('atmosphere scenes', () => {
  for (const theme of THEMES) {
    it(`${theme}: draws a minute of frames at every size, with real numbers`, () => {
      stubCanvas()
      for (const [width, height, ratio] of SIZES) {
        const calls: DrawCall[] = []
        const context = fakeContext(calls)
        const scene = SCENES[theme](width, height, ratio)
        let time = 0
        for (let frame = 0; frame < 1200; frame++) {
          time += 0.05
          scene.update(0.05)
          if (frame % 20 === 0) scene.draw(context, time)
        }
        expect(calls.length).toBeGreaterThan(100)
        expect(numbersIn(calls).every(Number.isFinite)).toBe(true)
      }
    })
  }

  it('draws the same frame twice for the same moment (nothing random per frame)', () => {
    stubCanvas()
    const scene = SCENES.ocean(800, 450, 1)
    const first: DrawCall[] = []
    const second: DrawCall[] = []
    scene.draw(fakeContext(first), 4)
    scene.draw(fakeContext(second), 4)
    expect(numbersIn(second)).toEqual(numbersIn(first))
  })

  it('lays the moonlight under the moon, clear of the timer label', () => {
    for (const [width, height] of SIZES) {
      const calls: DrawCall[] = []
      moonPath(fakeContext(calls), width, height, height * 0.3, height, 2)
      const centres = calls
        .filter((call) => call.name === 'ellipse')
        .map((call) => call.args[0] as number)
      const middle = centres.reduce((sum, x) => sum + x, 0) / centres.length
      // The moon is 40px wide with its left edge at 30% (atmosphere-scene.css)
      expect(middle).toBeCloseTo(width * 0.3 + 20, -1)
    }
  })
})
