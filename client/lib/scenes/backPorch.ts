// Pseudocode:
//   Dusk: a warm evening on the back porch
//   built once: the garden (far hill, trees, shrubs) and the porch (posts,
//   railing, floorboards, a mug of tea), with warm light on their edges
//   each frame:
//   -> fireflies glow and fade in the garden, some behind the shrubs
//   -> two strings of lights sway together and each bulb breathes softly
//   -> steam curls up from the mug, and a moth circles one bulb
import { TAU, glowSprite, random, stillLayer } from './canvas'
import type { BuildScene } from './types'

interface LightString {
  from: number
  to: number
  delay: number
}

interface Bulb {
  string: LightString
  along: number // share of the way along its string
  phase: number
}

interface Firefly {
  x: number
  y: number
  range: number
  speeds: [number, number]
  phases: [number, number]
  period: number
  offset: number
  size: number
  isBehind: boolean // behind the shrubs, so dimmer
}

const PORCH = '#17151f'
const WARM = '255,214,150'
const SWAY_SECONDS = 11
const STEAM_SECONDS = 6.6

// A rolling ridge line, for the far hill
function traceRidge(
  context: CanvasRenderingContext2D,
  width: number,
  base: number,
  height: number,
) {
  context.beginPath()
  context.moveTo(0, base)
  for (let x = 0; x <= width + 8; x += 8) {
    const rise = 0.6 + 0.4 * Math.sin((x / width) * 1.1 * TAU + 3)
    context.lineTo(x, base - height * rise)
  }
  context.lineTo(width, base + height * 20)
  context.lineTo(0, base + height * 20)
  context.closePath()
}

export const buildBackPorch: BuildScene = (width, height, ratio) => {
  const floor = height * 0.86
  const rail = height * 0.66
  const lightsTop = height * 0.27 // below the timer and progress bar
  const posts = [width * 0.04, width * 0.5, width * 0.96]
  const postWidth = width * 0.022
  const mug = { x: width * 0.79, y: rail }
  const glow = glowSprite(WARM)

  const garden = stillLayer(width, height, ratio, (context) => {
    // The last warm light of the day, low in the sky
    const dusk = context.createRadialGradient(
      width * 0.38,
      height * 0.6,
      0,
      width * 0.38,
      height * 0.6,
      width * 0.55,
    )
    dusk.addColorStop(0, 'rgba(227,183,140,0.2)')
    dusk.addColorStop(1, 'rgba(227,183,140,0)')
    context.fillStyle = dusk
    context.fillRect(0, 0, width, height)
    context.fillStyle = '#4e3d57'
    traceRidge(context, width, height * 0.6, height * 0.05)
    context.fill()
    // A row of round trees
    context.fillStyle = '#3a3048'
    for (let x = -20; x < width + 40; x += random(30, 70)) {
      const top = height * random(0.45, 0.53)
      const radius = width * random(0.025, 0.045)
      context.beginPath()
      context.ellipse(x, top + radius, radius, radius * 1.2, 0, 0, TAU)
      context.fill()
      context.fillRect(x - 2, top + radius, 4, height * 0.6 - top)
    }
    // Shrubs just beyond the railing
    context.fillStyle = '#2e2839'
    for (let shrub = 0; shrub < 18; shrub++) {
      const radius = height * random(0.035, 0.08)
      context.beginPath()
      context.ellipse(
        random(0, width),
        height * 0.66,
        radius * 1.5,
        radius,
        0,
        Math.PI,
        TAU,
      )
      context.fill()
    }
  })

  const porch = stillLayer(width, height, ratio, (context) => {
    context.fillStyle = PORCH
    context.fillRect(0, floor, width, height - floor)
    for (const x of posts) {
      context.fillRect(x - postWidth / 2, 0, postWidth, height)
      context.fillRect(
        x - postWidth * 0.8,
        rail - height * 0.012,
        postWidth * 1.6,
        height * 0.024,
      )
    }
    context.fillRect(0, rail, width, height * 0.018)
    context.fillRect(0, floor - height * 0.03, width, height * 0.016)
    for (let x = width * 0.016; x < width; x += width * 0.03) {
      if (posts.some((post) => Math.abs(post - x) < postWidth * 1.2)) continue
      context.fillRect(x - 2, rail, 4, floor - rail - height * 0.02)
    }
    context.fillRect(0, 0, width, height * 0.035) // the eave

    // Warm light along the top of the rail and the inner edges of the posts
    const edge = context.createLinearGradient(0, rail - 1, 0, rail + 3)
    edge.addColorStop(0, `rgba(${WARM},0)`)
    edge.addColorStop(0.5, `rgba(${WARM},0.28)`)
    edge.addColorStop(1, `rgba(${WARM},0)`)
    context.fillStyle = edge
    context.fillRect(0, rail - 1, width, 4)
    const litSides: [number, number][] = [
      [posts[0], 1],
      [posts[1], -1],
      [posts[1], 1],
      [posts[2], -1],
    ]
    for (const [x, side] of litSides) {
      const sheen = context.createLinearGradient(0, height * 0.1, 0, rail)
      sheen.addColorStop(0, `rgba(${WARM},0.2)`)
      sheen.addColorStop(1, `rgba(${WARM},0.03)`)
      context.fillStyle = sheen
      const edgeX = x + (side * postWidth) / 2 - (side > 0 ? 1.5 : 0)
      context.fillRect(edgeX, height * 0.035, 1.5, rail - height * 0.035)
    }

    // Floorboards, with a pool of light on them
    context.strokeStyle = 'rgba(255,255,255,0.03)'
    context.lineWidth = 1
    for (let y = floor + height * 0.018; y < height; y += height * 0.022) {
      context.beginPath()
      context.moveTo(0, y)
      context.lineTo(width, y)
      context.stroke()
    }
    const poolY = floor + height * 0.06
    const pool = context.createRadialGradient(
      width * 0.5,
      poolY,
      0,
      width * 0.5,
      poolY,
      width * 0.4,
    )
    pool.addColorStop(0, `rgba(${WARM},0.1)`)
    pool.addColorStop(1, `rgba(${WARM},0)`)
    context.fillStyle = pool
    context.fillRect(0, floor, width, height - floor)

    // A mug of tea on the rail, with its handle and a lit edge
    const mugWidth = width * 0.022
    const mugHeight = height * 0.035
    context.fillStyle = PORCH
    context.beginPath()
    context.roundRect(
      mug.x - mugWidth / 2,
      mug.y - mugHeight,
      mugWidth,
      mugHeight,
      3,
    )
    context.fill()
    context.lineWidth = 3
    context.strokeStyle = PORCH
    context.beginPath()
    context.arc(
      mug.x + mugWidth / 2,
      mug.y - mugHeight / 2,
      mugHeight * 0.28,
      -Math.PI / 2,
      Math.PI / 2,
    )
    context.stroke()
    context.fillStyle = `rgba(${WARM},0.25)`
    context.fillRect(
      mug.x - mugWidth / 2 + 2,
      mug.y - mugHeight,
      1.2,
      mugHeight - 2,
    )
  })

  // Two strings of lights, looping between the posts
  const strings: LightString[] = [
    [posts[0], posts[1]],
    [posts[1], posts[2]],
  ].map(([from, to], index) => ({
    from: from + postWidth / 2,
    to: to - postWidth / 2,
    delay: index * 0.6,
  }))
  const bulbs: Bulb[] = strings.flatMap((string) =>
    Array.from({ length: 9 }, (_, index) => ({
      string,
      along: (index + 1) / 10,
      phase: random(0, TAU),
    })),
  )
  const mothBulb = bulbs[13]
  const mothPhase = random(0, TAU)

  const fireflies: Firefly[] = Array.from({ length: 14 }, (_, index) => ({
    x: random(0, width),
    y: random(height * 0.42, height * 0.64),
    range: random(20, 50),
    speeds: [random(0.05, 0.12), random(0.07, 0.15)],
    phases: [random(0, TAU), random(0, TAU)],
    period: random(3.5, 7.5),
    offset: random(0, 10),
    size: random(0.6, 1.1),
    isBehind: index % 3 === 0,
  }))
  const steamOffsets = [0, 2.2, 4.4]
  const steamSways = steamOffsets.map(() => random(0, TAU))

  // Where a string hangs: it sways a little, the far end lagging behind
  function stringPoint(
    string: LightString,
    along: number,
    time: number,
  ): [number, number] {
    const sway = Math.sin(
      ((time - string.delay - along * 0.8) / SWAY_SECONDS) * TAU,
    )
    const dip = Math.sin(along * Math.PI)
    return [
      string.from +
        (string.to - string.from) * along +
        sway * dip * height * 0.006,
      lightsTop + dip * height * (0.08 + sway * 0.004),
    ]
  }

  function drawFireflies(
    context: CanvasRenderingContext2D,
    time: number,
    isBehind: boolean,
  ) {
    context.globalCompositeOperation = 'lighter'
    for (const fly of fireflies) {
      if (fly.isBehind !== isBehind) continue
      // Each glows for a moment, then rests in the dark
      const cycle = ((time + fly.offset) % fly.period) / fly.period
      const brightness =
        cycle < 0.55 ? Math.sin((cycle / 0.55) * Math.PI) ** 1.5 : 0
      if (brightness < 0.02) continue
      const x =
        fly.x + Math.sin(time * fly.speeds[0] + fly.phases[0]) * fly.range
      const y =
        fly.y + Math.sin(time * fly.speeds[1] + fly.phases[1]) * fly.range * 0.4
      const size = 34 * fly.size * (0.7 + 0.3 * brightness)
      context.globalAlpha = brightness * (isBehind ? 0.6 : 1)
      context.drawImage(glow, x - size / 2, y - size / 2, size, size)
    }
    context.globalAlpha = 1
    context.globalCompositeOperation = 'source-over'
  }

  function drawLights(context: CanvasRenderingContext2D, time: number) {
    context.strokeStyle = PORCH
    context.lineWidth = 1.4
    for (const string of strings) {
      context.beginPath()
      for (let point = 0; point <= 40; point++) {
        const [x, y] = stringPoint(string, point / 40, time)
        if (point) context.lineTo(x, y)
        else context.moveTo(x, y)
      }
      context.stroke()
    }
    for (const bulb of bulbs) {
      const [x, y] = stringPoint(bulb.string, bulb.along, time)
      const breathe = 0.75 + 0.25 * Math.sin(time * 0.45 + bulb.phase)
      // The bulb hangs from a short cap below the wire
      context.fillStyle = PORCH
      context.fillRect(x - 1.5, y, 3, 4)
      const size = width * 0.075 * breathe
      context.globalCompositeOperation = 'lighter'
      context.globalAlpha = 0.55 * breathe
      context.drawImage(glow, x - size / 2, y + 8 - size / 2, size, size)
      context.globalAlpha = 1
      context.globalCompositeOperation = 'source-over'
      context.fillStyle = `rgba(255,236,200,${0.75 + 0.2 * breathe})`
      context.beginPath()
      context.ellipse(x, y + 8, 2.4, 3.6, 0, 0, TAU)
      context.fill()
    }
  }

  function drawSteam(context: CanvasRenderingContext2D, time: number) {
    context.lineCap = 'round'
    steamOffsets.forEach((offset, index) => {
      // Each wisp rises over a few seconds, curling as it fades
      const age = ((time + offset) % STEAM_SECONDS) / STEAM_SECONDS
      const rise = height * 0.09 * age
      context.strokeStyle = `rgba(240,230,220,${Math.sin(age * Math.PI) * 0.22})`
      context.lineWidth = 2.2 * (1 - age * 0.5)
      context.beginPath()
      for (let point = 0; point <= 12; point++) {
        const along = point / 12
        const x =
          mug.x +
          Math.sin(along * 4 + time * 0.6 + steamSways[index]) * (2 + along * 7)
        const y = mug.y - height * 0.04 - rise - along * height * 0.05
        if (point) context.lineTo(x, y)
        else context.moveTo(x, y)
      }
      context.stroke()
    })
  }

  function drawMoth(context: CanvasRenderingContext2D, time: number) {
    const [bulbX, bulbY] = stringPoint(mothBulb.string, mothBulb.along, time)
    const angle = time * 0.9 + mothPhase
    const x = bulbX + Math.cos(angle) * 16 + Math.sin(time * 2.3) * 3
    const y = bulbY + 8 + Math.sin(angle * 1.3) * 9
    const flap = 1 + Math.sin(time * 22) * 0.6
    context.fillStyle = 'rgba(40,34,44,0.85)'
    for (const side of [-1, 1]) {
      context.beginPath()
      context.ellipse(x + side * 2, y, 2.4 * flap, 1.4, side * 0.4, 0, TAU)
      context.fill()
    }
  }

  return {
    // Everything here follows the clock, so there is nothing to move on
    update() {},

    draw(context, time) {
      drawFireflies(context, time, true)
      context.drawImage(garden, 0, 0, width, height)
      drawFireflies(context, time, false)
      context.drawImage(porch, 0, 0, width, height)
      drawSteam(context, time)
      drawLights(context, time)
      drawMoth(context, time)
    },
  }
}
