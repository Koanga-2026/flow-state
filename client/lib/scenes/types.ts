// Pseudocode:
//   a scene is built for one canvas size, then AtmosphereScene calls
//   update (move things on) and draw (paint the frame) once per frame

export interface Scene {
  // step: seconds since the last frame
  update(step: number): void
  // time: seconds the scene has been running, for slow repeating motion
  draw(context: CanvasRenderingContext2D, time: number): void
}

// width and height in CSS pixels; ratio is the screen's pixel density
export type BuildScene = (width: number, height: number, ratio: number) => Scene
