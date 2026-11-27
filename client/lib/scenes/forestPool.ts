// Pseudocode:
//   Forest: rain falling into a still forest pool at night
//   built once: the far bank of pines, ferns hanging in from the corners,
//   a few leaves resting on the water
//   each frame:
//   -> about one raindrop a second lands as a ripple that spreads and fades
//   -> drops gather on the near fern tips, then fall in with a bigger ripple
//   -> leaves drift, ferns sway, the bank's reflection and the moonlight shimmer
import { TAU, moonPath, random, stillLayer } from './canvas'
import type { BuildScene } from './types'

interface Ripple {
  x: number
  y: number
  age: number
  size: number
}

interface Drip {
  x: number
  y: number
  speed: number
  landY: number
}

interface Fern {
  x: number
  y: number
  angle: number
  length: number
  curl: number
  isNear: boolean
  phase: number
  tip: [number, number]
  nextDrip: number
}

interface Leaf {
  x: number
  y: number
  size: number
  angle: number
  drift: number
  phase: number
}

// Where each fern starts (as a share of the scene), which way it reaches
// and how much it curls
const FERNS = [
  { x: -0.03, y: -0.05, angle: 0.75, length: 0.6, curl: 0.022, isNear: true },
  { x: 0.1, y: -0.08, angle: 1.3, length: 0.42, curl: 0.03, isNear: false },
  { x: 1.03, y: -0.04, angle: 2.4, length: 0.62, curl: -0.022, isNear: true },
  { x: 0.9, y: -0.08, angle: 1.85, length: 0.4, curl: -0.03, isNear: false },
  { x: -0.04, y: 1.05, angle: -0.55, length: 0.5, curl: -0.02, isNear: true },
  { x: 1.04, y: 1.04, angle: -2.55, length: 0.48, curl: 0.02, isNear: true },
]

const RIPPLE_SECONDS = 7
const FERN_SWAY_SECONDS = 12

export const buildForestPool: BuildScene = (width, height, ratio) => {
  const horizon = height * 0.3 // where the far bank meets the water

  // Blurred once here; blurring every frame would be far too slow
  const bank = stillLayer(width, horizon, ratio, (context) => {
    context.filter = 'blur(1.2px)'
    const rows: [string, number, number][] = [
      ['#1d4440', 0.75, 46],
      ['#163735', 1, 30],
    ]
    for (const [shade, scale, count] of rows) {
      context.fillStyle = shade
      context.beginPath()
      context.moveTo(0, horizon)
      for (let tree = 0; tree <= count; tree++) {
        const x = (tree / count) * width + random(-6, 6)
        const top = horizon - height * random(0.05, 0.13) * scale
        const half = width * random(0.012, 0.02)
        context.lineTo(x - half, horizon - height * 0.02 * scale)
        context.lineTo(x, top)
        context.lineTo(x + half, horizon - height * 0.02 * scale)
      }
      context.lineTo(width, horizon)
      context.closePath()
      context.fill()
    }
    context.filter = 'none'
  })

  const ferns: Fern[] = FERNS.map((fern, index) => ({
    ...fern,
    x: fern.x * width,
    y: fern.y * height,
    length: fern.length * height,
    phase: index * 1.7,
    tip: [0, 0],
    nextDrip: random(1, 6),
  }))

  const leaves: Leaf[] = Array.from({ length: 4 }, () => ({
    x: random(0, width),
    y: random(horizon + height * 0.12, height * 0.85),
    size: random(0.8, 1.3),
    angle: random(0, TAU),
    drift: random(1.5, 3),
    phase: random(0, TAU),
  }))

  let ripples: Ripple[] = []
  let drips: Drip[] = []
  let nextDrop = 0

  // Nearer the bottom is nearer the viewer, so everything there is bigger
  function nearness(y: number): number {
    return 0.45 + 0.9 * ((y - horizon) / (height - horizon))
  }

  function addRipple(x: number, y: number, size = 1) {
    ripples.push({ x, y, age: 0, size: size * nearness(y) })
  }

  function drawWater(context: CanvasRenderingContext2D, time: number) {
    // The bank's mirror image, each strip nudged sideways by the moving water
    const strip = 2
    context.globalAlpha = 0.55
    for (let y = 0; y < horizon * 0.9; y += strip) {
      const depth = y / horizon
      const shift = Math.sin(time * 0.9 + y * 0.12) * (1.5 + depth * 5)
      context.drawImage(
        bank,
        0,
        (horizon - y - strip) * ratio,
        bank.width,
        strip * ratio,
        shift,
        horizon + y,
        width,
        strip,
      )
    }
    context.globalAlpha = 1
    context.drawImage(bank, 0, 0, width, horizon)

    // A faint line of light where the bank meets the water
    const edge = context.createLinearGradient(0, horizon - 2, 0, horizon + 6)
    edge.addColorStop(0, 'rgba(214,231,172,0)')
    edge.addColorStop(0.5, 'rgba(214,231,172,0.12)')
    edge.addColorStop(1, 'rgba(214,231,172,0)')
    context.fillStyle = edge
    context.fillRect(0, horizon - 2, width, 8)

    moonPath(context, width, height, horizon, height * 0.92, time)
  }

  function drawRipples(context: CanvasRenderingContext2D) {
    for (const ripple of ripples) {
      // A splash of light where the drop lands
      if (ripple.age < 0.35) {
        const flash = 1 - ripple.age / 0.35
        context.fillStyle = `rgba(240,244,225,${0.5 * flash})`
        context.beginPath()
        context.ellipse(
          ripple.x,
          ripple.y,
          2.2 * ripple.size,
          ripple.size,
          0,
          0,
          TAU,
        )
        context.fill()
      }
      for (const delay of [0, 0.45, 0.95]) {
        const age = ripple.age - delay
        if (age <= 0) continue
        const radius = (age * 13 + age * age * 0.6) * ripple.size
        const fade = Math.max(0, 1 - age / 5.6) ** 1.6
        const thickness = Math.max(0.6, 2.2 * ripple.size * (1 - age / 6))
        const inner = Math.max(0, radius - thickness)
        // Each ring is a bright crest with a darker trough just inside it
        context.lineWidth = thickness
        context.strokeStyle = `rgba(0,10,10,${0.35 * fade})`
        context.beginPath()
        context.ellipse(
          ripple.x,
          ripple.y + thickness * 0.4,
          inner,
          inner * 0.3,
          0,
          0,
          TAU,
        )
        context.stroke()
        context.strokeStyle = `rgba(214,231,172,${0.6 * fade})`
        context.beginPath()
        context.ellipse(ripple.x, ripple.y, radius, radius * 0.3, 0, 0, TAU)
        context.stroke()
      }
    }
  }

  function drawLeaves(context: CanvasRenderingContext2D, time: number) {
    for (const leaf of leaves) {
      const size = 9 * leaf.size * nearness(leaf.y)
      const bob = Math.sin(time * 0.8 + leaf.phase)
      context.save()
      context.translate(leaf.x, leaf.y + bob * 0.8)
      context.scale(1, 0.45) // seen from above, at an angle
      context.rotate(leaf.angle + bob * 0.06)
      context.fillStyle = '#35553c'
      context.beginPath()
      context.moveTo(-size, 0)
      context.quadraticCurveTo(0, -size * 0.55, size, 0)
      context.quadraticCurveTo(0, size * 0.55, -size, 0)
      context.fill()
      context.strokeStyle = 'rgba(214,231,172,0.35)'
      context.lineWidth = 0.8
      context.beginPath()
      context.moveTo(-size * 0.9, 0)
      context.lineTo(size * 0.9, 0)
      context.stroke()
      context.restore()
    }
  }

  function drawFern(
    context: CanvasRenderingContext2D,
    fern: Fern,
    time: number,
  ) {
    const sway = 0.045 * Math.sin((time / FERN_SWAY_SECONDS) * TAU + fern.phase)
    let x = fern.x
    let y = fern.y
    let angle = fern.angle + sway
    const steps = 26
    const segment = fern.length / steps
    // Far ferns are paler and see-through instead of blurred
    context.fillStyle = fern.isNear ? '#0e2523' : '#21504a'
    context.strokeStyle = context.fillStyle
    context.globalAlpha = fern.isNear ? 1 : 0.7
    const spine: [number, number, number][] = [[x, y, angle]]
    for (let step = 0; step < steps; step++) {
      angle += fern.curl + sway * 0.04
      x += Math.cos(angle) * segment
      y += Math.sin(angle) * segment
      spine.push([x, y, angle])
    }
    context.lineWidth = 2
    context.beginPath()
    spine.forEach(([pointX, pointY], index) =>
      index ? context.lineTo(pointX, pointY) : context.moveTo(pointX, pointY),
    )
    context.stroke()

    // Pairs of tapering leaflets, shrinking towards the tip, as one shape
    context.beginPath()
    for (let index = 1; index < spine.length; index++) {
      const [pointX, pointY, spineAngle] = spine[index]
      const shrink = 1 - index / spine.length
      const length =
        segment * 3.1 * Math.sin(Math.PI * (0.15 + 0.85 * shrink)) + 2
      for (const side of [-1, 1]) {
        const leafAngle =
          spineAngle + side * 1.05 + side * 0.1 * Math.sin(time * 0.5 + index)
        const tipX = pointX + Math.cos(leafAngle) * length
        const tipY = pointY + Math.sin(leafAngle) * length
        const bulge = length * 0.22
        const middleX = (pointX + tipX) / 2
        const middleY = (pointY + tipY) / 2
        context.moveTo(pointX, pointY)
        context.quadraticCurveTo(
          middleX + Math.cos(leafAngle - Math.PI / 2) * bulge,
          middleY + Math.sin(leafAngle - Math.PI / 2) * bulge,
          tipX,
          tipY,
        )
        context.quadraticCurveTo(
          middleX + Math.cos(leafAngle + Math.PI / 2) * bulge,
          middleY + Math.sin(leafAngle + Math.PI / 2) * bulge,
          pointX,
          pointY,
        )
      }
    }
    context.fill()
    context.globalAlpha = 1
    const tip = spine[spine.length - 1]
    fern.tip = [tip[0], tip[1]]

    // A bead of water gathering at the tip before it drips
    if (dripsFrom(fern)) {
      const swell = Math.max(0, 1 - fern.nextDrip / 4)
      context.fillStyle = `rgba(230,240,220,${0.5 * swell})`
      context.beginPath()
      context.arc(fern.tip[0], fern.tip[1] + 2, 1 + swell * 1.6, 0, TAU)
      context.fill()
    }
  }

  // Only the near ferns hanging over the water from the top drip into it
  function dripsFrom(fern: Fern): boolean {
    return fern.isNear && fern.y < height / 2
  }

  function drawDrips(context: CanvasRenderingContext2D) {
    context.strokeStyle = 'rgba(230,240,220,0.55)'
    context.lineWidth = 1.4
    context.lineCap = 'round'
    for (const drip of drips) {
      const tail = Math.min(14, drip.speed * 0.02)
      context.beginPath()
      context.moveTo(drip.x, drip.y - tail)
      context.lineTo(drip.x, drip.y)
      context.stroke()
    }
  }

  return {
    update(step) {
      nextDrop -= step
      if (nextDrop <= 0) {
        addRipple(
          random(width * 0.08, width * 0.92),
          random(horizon + height * 0.04, height * 0.95),
          random(0.7, 1.1),
        )
        nextDrop = random(0.6, 1.5)
      }
      for (const ripple of ripples) ripple.age += step
      ripples = ripples.filter((ripple) => ripple.age < RIPPLE_SECONDS)

      for (const fern of ferns) {
        if (!dripsFrom(fern)) continue
        fern.nextDrip -= step
        if (fern.nextDrip <= 0) {
          const [x, y] = fern.tip
          const landY = Math.max(
            y + height * 0.18,
            horizon + height * random(0.2, 0.45),
          )
          drips.push({ x, y, speed: 0, landY })
          fern.nextDrip = random(4, 9)
        }
      }
      for (const drip of drips) {
        drip.speed += 900 * step
        drip.y += drip.speed * step
        if (drip.y >= drip.landY) addRipple(drip.x, drip.landY, 1.5)
      }
      drips = drips.filter((drip) => drip.y < drip.landY)

      for (const leaf of leaves) {
        leaf.x += leaf.drift * step
        if (leaf.x > width + 20) leaf.x = -20
      }
    },

    draw(context, time) {
      drawWater(context, time)
      drawRipples(context)
      drawLeaves(context, time)
      drawDrips(context)
      for (const fern of ferns) if (!fern.isNear) drawFern(context, fern, time)
      for (const fern of ferns) if (fern.isNear) drawFern(context, fern, time)
    },
  }
}
