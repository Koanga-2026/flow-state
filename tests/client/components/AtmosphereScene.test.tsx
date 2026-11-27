// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AtmosphereScene from '../../../client/components/AtmosphereScene'
import type { DrawCall } from '../../helpers/fakeCanvas'
import { stubCanvas } from '../../helpers/fakeCanvas'

let calls: DrawCall[]
let frames: FrameRequestCallback[]

// The number of times the scene was cleared and redrawn
const redraws = () => calls.filter((call) => call.name === 'clearRect').length

// Runs the animation loop's next frame, a twentieth of a second later
function nextFrame() {
  const callback = frames.shift()
  callback?.(performance.now() + 50)
}

function reduceMotion(isReduced: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: isReduced }))
}

beforeEach(() => {
  calls = stubCanvas()
  frames = []
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    frames.push(callback)
    return frames.length
  })
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
  // jsdom doesn't lay anything out, so give the canvas a size
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(450)
  reduceMotion(false)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('AtmosphereScene', () => {
  it('draws a decorative canvas, hidden from screen readers', () => {
    const { container } = render(
      <AtmosphereScene theme="forest" isPaused={false} />,
    )

    const canvas = container.querySelector('canvas')
    expect(canvas).toHaveAttribute('aria-hidden', 'true')
    expect(canvas).toHaveClass('atmosphere-scene')
    expect(redraws()).toBe(1)
  })

  it('moves the scene on every frame', () => {
    render(<AtmosphereScene theme="ocean" isPaused={false} />)

    nextFrame()
    nextFrame()
    expect(redraws()).toBe(3)
  })

  it('holds the scene still while the session is paused', () => {
    const { rerender } = render(
      <AtmosphereScene theme="dusk" isPaused={false} />,
    )
    nextFrame()
    rerender(<AtmosphereScene theme="dusk" isPaused />)
    nextFrame()
    nextFrame()
    expect(redraws()).toBe(2)

    rerender(<AtmosphereScene theme="dusk" isPaused={false} />)
    nextFrame()
    expect(redraws()).toBe(3)
  })

  it('shows a still frame when the device asks for reduced motion', () => {
    reduceMotion(true)
    render(<AtmosphereScene theme="forest" isPaused={false} />)

    nextFrame()
    nextFrame()
    expect(redraws()).toBe(1)
  })

  it('stops its animation loop when it leaves the screen', () => {
    const { unmount } = render(
      <AtmosphereScene theme="forest" isPaused={false} />,
    )
    unmount()

    expect(window.cancelAnimationFrame).toHaveBeenCalled()
  })
})
