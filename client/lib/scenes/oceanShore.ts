// Pseudocode:
//   Ocean: a quiet beach at night
//   built once: the sand, a low headland with a lighthouse, dune grass
//   each frame:
//   -> low swells roll in across the sea, under a shimmering moon path
//   -> three waves take turns sliding up the beach in a line of foam,
//      then draw back, leaving lace and wet sand that shines and dries
//   -> the lighthouse swells into a soft glow every few seconds
//   -> the dune grass sways in the corners
import { TAU, moonPath, random, stillLayer } from './canvas'
import type { BuildScene } from './types'

interface Bubble {
  x: number // share of the width
  back: number // pixels behind the foam line
  size: number
}

interface Wave {
  offset: number
  reach: number
  seed: number
  cycle: number
  bubbles: Bubble[]
}

interface Tuft {
  x: number
  height: number
  lean: number
  phase: number
  shade: string
}

const WAVE_SECONDS = 9 // for one wave to come in and go back
const COMING_IN = 0.38 // share of a wave's time spent coming in
const LIGHTHOUSE_SECONDS = 8
const GRASS_SWAY_SECONDS = 10
const FOAM = '236,248,242'

// How far up the beach a wave is (0 to 1), and whether it's still coming in
function waveState(wave: Wave, time: number) {
  const phase = ((time + wave.offset) % WAVE_SECONDS) / WAVE_SECONDS
  const isComing = phase < COMING_IN
  const progress = isComing
    ? 1 - (1 - phase / COMING_IN) ** 2.2
    : 1 - ((phase - COMING_IN) / (1 - COMING_IN)) ** 1.3
  return { phase, progress, isComing }
}

// Each time a wave comes in, it gets a fresh reach and shape
function refreshWave(wave: Wave): void {
  wave.reach = random(0.12, 0.24)
  wave.seed = random(0, 100)
  wave.bubbles = Array.from({ length: 90 }, () => ({
    x: Math.random(),
    back: random(2, 26),
    size: random(0.6, 1.8),
  }))
}

export const buildOceanShore: BuildScene = (width, height, ratio) => {
  const horizon = height * 0.3
  const shoreline = height * 0.58 // where the beach starts
  // Along the headland, away from the timer in the top-left corner
  const lighthouse = { x: width * 0.19, y: horizon - height * 0.06 }

  const still = stillLayer(width, height, ratio, (context) => {
    // The beach, fading in so the water's edge has no hard line
    const top = shoreline - height * 0.04
    const sand = context.createLinearGradient(0, top, 0, height)
    sand.addColorStop(0, 'rgba(30,62,70,0)')
    sand.addColorStop(0.14, 'rgba(30,62,70,0.92)')
    sand.addColorStop(1, '#13262c')
    context.fillStyle = sand
    context.fillRect(0, top, width, height)
    // Fine grain in the sand
    for (let grain = 0; grain < (width * height) / 180; grain++) {
      context.fillStyle =
        Math.random() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)'
      context.fillRect(random(0, width), random(shoreline, height), 1, 1)
    }

    // A low headland on the far left
    context.fillStyle = '#132c38'
    context.beginPath()
    context.moveTo(0, horizon - height * 0.05)
    context.bezierCurveTo(
      width * 0.08,
      horizon - height * 0.06,
      width * 0.15,
      horizon - height * 0.035,
      width * 0.22,
      horizon - height * 0.02,
    )
    context.bezierCurveTo(
      width * 0.26,
      horizon - height * 0.015,
      width * 0.29,
      horizon - height * 0.006,
      width * 0.31,
      horizon,
    )
    context.lineTo(0, horizon)
    context.closePath()
    context.fill()

    // The lighthouse tower and its lamp room
    context.fillStyle = '#10252f'
    context.fillRect(
      lighthouse.x - width * 0.003,
      lighthouse.y,
      width * 0.006,
      height * 0.035,
    )
    context.fillRect(
      lighthouse.x - width * 0.0045,
      lighthouse.y - height * 0.007,
      width * 0.009,
      height * 0.008,
    )
  })

  // Dune grass in the bottom corners, tallest in the middle of each clump
  const tufts: Tuft[] = []
  const clumps: [number, number, number][] = [
    [-0.02, 0.16, 26],
    [0.86, 1.02, 22],
  ]
  for (const [from, to, count] of clumps) {
    for (let blade = 0; blade < count; blade++) {
      const x = width * random(from, to)
      const edge =
        Math.min(Math.abs(x / width - from), Math.abs(to - x / width)) /
        (to - from)
      tufts.push({
        x,
        height: height * random(0.08, 0.2) * (0.5 + edge),
        lean: random(-0.35, 0.35) + (from < 0.5 ? 0.15 : -0.15),
        phase: random(0, TAU),
        shade: Math.random() < 0.5 ? '#0d1f25' : '#152e36',
      })
    }
  }

  const waves: Wave[] = [0, 1, 2].map((index) => {
    const wave: Wave = {
      offset: (index * WAVE_SECONDS) / 3,
      reach: 0,
      seed: 0,
      cycle: -1,
      bubbles: [],
    }
    refreshWave(wave)
    return wave
  })

  // The uneven edge of a wave, shifting slowly so no two look alike
  function edgeAt(wave: Wave, x: number, y: number, time: number): number {
    return (
      y +
      Math.sin(x * 0.0055 + wave.seed + time * 0.05) * height * 0.022 +
      Math.sin(x * 0.019 + wave.seed * 2) * height * 0.007 +
      Math.sin(x * 0.07 + wave.seed * 3) * height * 0.0025
    )
  }

  function traceEdge(
    context: CanvasRenderingContext2D,
    wave: Wave,
    y: number,
    time: number,
    gap: number,
  ) {
    for (let x = 0; x <= width; x += gap) {
      context.lineTo(x, edgeAt(wave, x, y, time))
    }
  }

  function drawSea(context: CanvasRenderingContext2D, time: number) {
    // A pale line of light along the horizon
    const haze = context.createLinearGradient(
      0,
      horizon - height * 0.05,
      0,
      horizon + 3,
    )
    haze.addColorStop(0, 'rgba(170,212,204,0)')
    haze.addColorStop(1, 'rgba(170,212,204,0.12)')
    context.fillStyle = haze
    context.fillRect(0, horizon - height * 0.05, width, height * 0.05 + 3)

    // Low swells rolling in, each a dark trough under a lit crest
    const swells = 18
    for (let index = 0; index < swells; index++) {
      const distance = (index / swells + time * 0.012) % 1
      const y = horizon + (shoreline - horizon) * distance ** 1.6
      const amplitude = 0.5 + distance * height * 0.008
      const fade = Math.min(1, distance * 6) * Math.min(1, (1 - distance) * 5)
      context.beginPath()
      for (let x = 0; x <= width; x += 12) {
        const wobble =
          Math.sin(
            x * (0.004 + 0.005 * (1 - distance)) + index * 1.7 + time * 0.3,
          ) * amplitude
        if (x) context.lineTo(x, y + wobble)
        else context.moveTo(x, y + wobble)
      }
      context.lineWidth = 1 + distance * 2
      context.strokeStyle = `rgba(4,18,26,${0.3 * fade})`
      context.stroke()
      context.save()
      context.translate(0, -context.lineWidth * 0.7)
      context.lineWidth = 0.6 + distance
      context.strokeStyle = `rgba(184,231,223,${(0.06 + distance * 0.2) * fade})`
      context.stroke()
      context.restore()
    }
    moonPath(context, width, height, horizon, shoreline + height * 0.02, time)
  }

  function drawLighthouse(context: CanvasRenderingContext2D, time: number) {
    // A slow swell of light, never a sharp flash
    const pulse = Math.max(0, Math.sin((time / LIGHTHOUSE_SECONDS) * TAU)) ** 6
    const radius = width * 0.03
    const glow = context.createRadialGradient(
      lighthouse.x,
      lighthouse.y,
      0,
      lighthouse.x,
      lighthouse.y,
      radius,
    )
    glow.addColorStop(0, `rgba(250,226,170,${0.15 + 0.55 * pulse})`)
    glow.addColorStop(1, 'rgba(250,226,170,0)')
    context.globalCompositeOperation = 'lighter'
    context.fillStyle = glow
    context.beginPath()
    context.arc(lighthouse.x, lighthouse.y, radius, 0, TAU)
    context.fill()
    context.globalCompositeOperation = 'source-over'
  }

  function drawWave(
    context: CanvasRenderingContext2D,
    wave: Wave,
    time: number,
  ) {
    const cycle = Math.floor((time + wave.offset) / WAVE_SECONDS)
    if (cycle !== wave.cycle) {
      refreshWave(wave)
      wave.cycle = cycle
    }
    const { phase, progress, isComing } = waveState(wave, time)
    const reach = shoreline + progress * height * wave.reach
    const highest = shoreline + height * wave.reach
    const goingBack = (phase - COMING_IN) / (1 - COMING_IN)

    // Wet sand where the wave has been, drying as it draws back
    if (!isComing) {
      const wetness = 1 - goingBack
      context.beginPath()
      context.moveTo(0, shoreline - 4)
      traceEdge(context, wave, highest, time, 10)
      context.lineTo(width, shoreline - 4)
      context.closePath()
      context.fillStyle = `rgba(8,24,30,${0.22 * wetness})`
      context.fill()
      context.save()
      context.clip()
      moonPath(context, width, height, shoreline, highest, time, 0.7 * wetness)
      context.restore()
      // A lace of foam left where the wave reached, slowly breaking up
      context.fillStyle = `rgba(${FOAM},${0.4 * wetness ** 1.5})`
      for (const bubble of wave.bubbles) {
        if ((bubble.x * 97 + phase * 3) % 1 < phase * 0.9) continue
        const x = bubble.x * width
        const y = edgeAt(wave, x, highest, time) - bubble.back * 0.4
        context.fillRect(x, y, bubble.size, bubble.size * 0.7)
      }
    }

    // The thin sheet of water, clearest at its edge
    context.beginPath()
    context.moveTo(0, shoreline - 6)
    traceEdge(context, wave, reach, time, 10)
    context.lineTo(width, shoreline - 6)
    context.closePath()
    const sheet = context.createLinearGradient(0, shoreline - 6, 0, reach)
    sheet.addColorStop(0, 'rgba(120,190,190,0)')
    sheet.addColorStop(1, `rgba(120,190,190,${0.05 + 0.11 * progress})`)
    context.fillStyle = sheet
    context.fill()

    // The foam edge: a bright line with bubbles trailing behind it
    const foam = isComing ? 0.75 : 0.75 * (1 - goingBack) ** 0.8
    context.lineWidth = isComing ? 2 : 1.2
    context.strokeStyle = `rgba(${FOAM},${foam})`
    context.beginPath()
    context.moveTo(0, edgeAt(wave, 0, reach, time))
    traceEdge(context, wave, reach, time, 6)
    context.stroke()
    context.fillStyle = `rgba(${FOAM},${foam * 0.55})`
    for (const bubble of wave.bubbles) {
      const x = bubble.x * width
      const y =
        edgeAt(wave, x, reach, time) - bubble.back * (isComing ? 1 : 0.5)
      context.fillRect(x, y, bubble.size, bubble.size * 0.7)
    }
  }

  function drawGrass(context: CanvasRenderingContext2D, time: number) {
    context.lineCap = 'round'
    context.lineWidth = 2.2
    for (const tuft of tufts) {
      const sway =
        Math.sin((time / GRASS_SWAY_SECONDS) * TAU + tuft.phase) * 0.08 +
        Math.sin(time * 0.9 + tuft.phase) * 0.015
      const lean = tuft.lean + sway
      context.strokeStyle = tuft.shade
      context.beginPath()
      context.moveTo(tuft.x, height + 2)
      context.quadraticCurveTo(
        tuft.x + lean * tuft.height * 0.3,
        height - tuft.height * 0.55,
        tuft.x + lean * tuft.height,
        height - tuft.height,
      )
      context.stroke()
    }
  }

  return {
    // Everything here follows the clock, so there is nothing to move on
    update() {},

    draw(context, time) {
      drawSea(context, time)
      context.drawImage(still, 0, 0, width, height)
      drawLighthouse(context, time)
      // The wave furthest up the beach is drawn last, on top
      const ordered = [...waves].sort(
        (first, second) =>
          waveState(first, time).progress - waveState(second, time).progress,
      )
      for (const wave of ordered) drawWave(context, wave, time)
      drawGrass(context, time)
    },
  }
}
