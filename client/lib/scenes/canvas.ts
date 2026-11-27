// Pseudocode:
//   small drawing helpers shared by the atmosphere scenes:
//   - random: a number between two values
//   - stillLayer: draw the parts of a scene that never move once, to reuse
//   - glowSprite: one soft glow, stamped wherever a light is
//   - moonPath: moonlight on water, as shimmering dashes under the moon

export const TAU = Math.PI * 2

// Where the moon sits while a scene shows (see atmosphere-scene.css), as a
// share of the width, and half the moon's size to reach its centre
export const MOON_X = 0.3
export const MOON_RADIUS = 20

export function random(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

export function stillLayer(
  width: number,
  height: number,
  ratio: number,
  paint: (context: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  const layer = document.createElement('canvas')
  layer.width = Math.max(1, Math.ceil(width * ratio))
  layer.height = Math.max(1, Math.ceil(height * ratio))
  const context = layer.getContext('2d')
  if (context) {
    context.scale(ratio, ratio)
    paint(context)
  }
  return layer
}

// rgb is 'red,green,blue', e.g. '255,214,150'
export function glowSprite(rgb: string, size = 96): HTMLCanvasElement {
  return stillLayer(size, size, 1, (context) => {
    const middle = size / 2
    const glow = context.createRadialGradient(
      middle,
      middle,
      0,
      middle,
      middle,
      middle,
    )
    glow.addColorStop(0, `rgba(${rgb},1)`)
    glow.addColorStop(0.12, `rgba(${rgb},0.55)`)
    glow.addColorStop(0.4, `rgba(${rgb},0.12)`)
    glow.addColorStop(1, `rgba(${rgb},0)`)
    context.fillStyle = glow
    context.fillRect(0, 0, size, size)
  })
}

// Dashes widen and fade towards the viewer, and shimmer over time
export function moonPath(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  top: number,
  bottom: number,
  time: number,
  brightness = 1,
): void {
  context.globalCompositeOperation = 'lighter'
  for (let y = top + 3; y < bottom; y += 4 + (y - top) * 0.03) {
    const depth = (y - top) / (height - top)
    const shimmer = 0.5 + 0.5 * Math.sin(time * 1.3 + y * 0.31)
    const spread = width * (0.01 + depth * 0.06)
    const pieces = 1 + Math.floor(depth * 4)
    for (let piece = 0; piece < pieces; piece++) {
      const x =
        width * MOON_X +
        MOON_RADIUS +
        Math.sin(time * 0.6 + y * 0.05 + piece * 2.1) * spread
      const length =
        width * (0.008 + 0.028 * (1 - depth)) * (0.4 + shimmer * 0.6)
      const alpha = brightness * (0.15 + shimmer * 0.13) * (1 - depth * 0.8)
      context.fillStyle = `rgba(229,240,232,${alpha})`
      context.beginPath()
      context.ellipse(x, y, length, 0.6 + depth * 1.4, 0, 0, TAU)
      context.fill()
    }
  }
  context.globalCompositeOperation = 'source-over'
}
