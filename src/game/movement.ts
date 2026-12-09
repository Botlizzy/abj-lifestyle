export type MovementVector = { x: number; z: number }

/** Convert local right/forward input into the world axes used by an avatar-facing camera. */
export function localInputToWorld(side: number, forward: number, yaw: number): MovementVector {
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  return {
    x: side * cos + forward * sin,
    z: forward * cos - side * sin,
  }
}
