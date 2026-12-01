// Pseudocode:
//   a picture's link -> the style that shows it in place of the theme's artwork
//   no link          -> no style, so the theme's artwork shows
//   thumbnailImage   -> the same, with the theme's artwork behind it, because
//                       a past session's picture may have been deleted

import type { CSSProperties } from 'react'

export function sceneImage(url?: string | null): CSSProperties | undefined {
  if (!url) return undefined
  return { '--scene-image': `url(${JSON.stringify(url)})` } as CSSProperties
}

export function thumbnailImage(url?: string | null): CSSProperties | undefined {
  if (!url) return undefined
  return { backgroundImage: `url(${JSON.stringify(url)}), var(--scene-image)` }
}
