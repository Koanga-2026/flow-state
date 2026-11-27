// Pseudocode:
//   draw the atmosphere's scene on a canvas behind the focus timer
//   -> build the scene to fit the canvas, and again whenever it resizes
//   -> run it for a few seconds first, so it opens mid-scene
//   -> each frame: move it on and redraw
//   -> paused, tab hidden, or reduced motion -> hold the current frame still
//   hidden from screen readers because it is decoration only

import { useEffect, useRef } from 'react'
import type { NatureTheme } from '../../models/session'
import { SCENES } from '../lib/scenes'
import type { Scene } from '../lib/scenes/types'
import '../styles/atmosphere-scene.css'

interface Props {
  theme: NatureTheme
  isPaused: boolean
}

const WARM_UP_STEPS = 120
const WARM_UP_STEP = 0.05 // seconds
const LONGEST_STEP = 0.05 // so a slow frame doesn't make things jump

function AtmosphereScene({ theme, isPaused }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // A ref, so pausing doesn't rebuild the scene
  const isPausedRef = useRef(isPaused)

  useEffect(() => {
    isPausedRef.current = isPaused
  }, [isPaused])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let scene: Scene | null = null
    let ratio = 1
    let time = 0
    let frame = 0
    let last = performance.now()

    function render() {
      if (!scene || !canvas || !context) return
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight)
      scene.draw(context, time)
    }

    function fit() {
      if (!canvas) return
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      ratio = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      scene = SCENES[theme](width, height, ratio)
      for (let step = 0; step < WARM_UP_STEPS; step++) {
        time += WARM_UP_STEP
        scene.update(WARM_UP_STEP)
      }
      render()
    }

    function tick(now: number) {
      const step = Math.min(LONGEST_STEP, (now - last) / 1000)
      last = now
      const isStill = isPausedRef.current || motion?.matches || document.hidden
      if (scene && !isStill) {
        time += step
        scene.update(step)
        render()
      }
      frame = requestAnimationFrame(tick)
    }

    fit()
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    observer?.observe(canvas)
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
    }
  }, [theme])

  return (
    <canvas ref={canvasRef} className="atmosphere-scene" aria-hidden="true" />
  )
}

export default AtmosphereScene
