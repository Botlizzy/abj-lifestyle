import { describe, expect, it } from 'vitest'
import { localInputToWorld } from '../src/game/movement'

describe('camera-relative movement input', () => {
  it('maps stick up and right to the initial camera axes', () => {
    expect(localInputToWorld(0, 1, 0)).toEqual({ x: 0, z: 1 })
    expect(localInputToWorld(1, 0, 0)).toEqual({ x: 1, z: 0 })
  })

  it('keeps stick directions aligned with the camera after the player turns', () => {
    const quarterTurn = Math.PI / 2
    const forward = localInputToWorld(0, 1, quarterTurn)
    const right = localInputToWorld(1, 0, quarterTurn)
    expect(forward.x).toBeCloseTo(1)
    expect(forward.z).toBeCloseTo(0)
    expect(right.x).toBeCloseTo(0)
    expect(right.z).toBeCloseTo(-1)
  })

  it('preserves backward and left directions', () => {
    expect(localInputToWorld(0, -1, 0)).toEqual({ x: 0, z: -1 })
    expect(localInputToWorld(-1, 0, 0)).toEqual({ x: -1, z: 0 })
  })
})
