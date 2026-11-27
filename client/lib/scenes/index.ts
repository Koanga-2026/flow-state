// Pseudocode:
//   each nature atmosphere -> the scene drawn behind its focus timer
import type { NatureTheme } from '../../../models/session'
import { buildBackPorch } from './backPorch'
import { buildForestPool } from './forestPool'
import { buildOceanShore } from './oceanShore'
import type { BuildScene } from './types'

export const SCENES: Record<NatureTheme, BuildScene> = {
  forest: buildForestPool,
  ocean: buildOceanShore,
  dusk: buildBackPorch,
}
