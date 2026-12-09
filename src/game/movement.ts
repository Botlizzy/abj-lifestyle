export type MovementVector = { x: number; z: number }
export type LocalMovementInput = { side: number; forward: number }

/** Normalize keyboard aliases to the same local axes as the analog stick. */
export function keyboardMovementInput(keys: ReadonlySet<string>): LocalMovementInput {
  return {
    side: Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft')),
    forward: Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown')),
  }
}

/** Convert local right/forward input into the world axes used by an avatar-facing camera. */
export function localInputToWorld(side: number, forward: number, yaw: number): MovementVector {
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  return {
    x: side * cos + forward * sin,
    z: forward * cos - side * sin,
  }
}
