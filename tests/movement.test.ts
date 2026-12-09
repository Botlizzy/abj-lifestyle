import { describe, expect, it } from 'vitest'
import { keyboardMovementInput, localInputToWorld } from '../src/game/movement'

describe('camera-relative movement input', () => {
  it('maps WASD and arrow-key aliases to forward, backward, right, and left', () => {
    expect(keyboardMovementInput(new Set(['w']))).toEqual({ side: 0, forward: 1 })
    expect(keyboardMovementInput(new Set(['arrowup']))).toEqual({ side: 0, forward: 1 })
    expect(keyboardMovementInput(new Set(['s', 'arrowdown']))).toEqual({ side: 0, forward: -1 })
    expect(keyboardMovementInput(new Set(['d', 'arrowright']))).toEqual({ side: 1, forward: 0 })
    expect(keyboardMovementInput(new Set(['a', 'arrowleft']))).toEqual({ side: -1, forward: 0 })
  })

  it('maps stick up and screen-right to the initial camera axes', () => {
    expect(localInputToWorld(0, 1, 0)).toEqual({ x: 0, z: 1 })
    expect(localInputToWorld(1, 0, 0)).toEqual({ x: -1, z: 0 })
    expect(localInputToWorld(-1, 0, 0)).toEqual({ x: 1, z: 0 })
  })

  it('keeps stick directions aligned with the camera after the player turns', () => {
    const quarterTurn = Math.PI / 2
    const forward = localInputToWorld(0, 1, quarterTurn)
    const right = localInputToWorld(1, 0, quarterTurn)
    expect(forward.x).toBeCloseTo(1)
    expect(forward.z).toBeCloseTo(0)
    expect(right.x).toBeCloseTo(0)
    expect(right.z).toBeCloseTo(1)
  })

  it('preserves backward and left directions', () => {
    expect(localInputToWorld(0, -1, 0)).toEqual({ x: 0, z: -1 })
    expect(localInputToWorld(-1, 0, 0)).toEqual({ x: 1, z: 0 })
  })
})
