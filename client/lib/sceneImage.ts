// Pseudocode:
//   a picture's link -> the style that shows it in place of the theme's artwork
//   no link          -> no style, so the theme's artwork shows

import type { CSSProperties } from 'react'

export function sceneImage(url?: string | null): CSSProperties | undefined {
  if (!url) return undefined
  return { '--scene-image': `url(${JSON.stringify(url)})` } as CSSProperties
}
