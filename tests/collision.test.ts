import { describe, expect, it } from 'vitest'
import { isBlocked, slideMove, type CollisionBounds } from '../src/game/collision'

const wall: CollisionBounds = { minX: 0, maxX: 1, minY: 0, maxY: 3, minZ: -4, maxZ: 4 }

describe('player wall collision', () => {
  it('blocks entry into a wall using the player radius', () => {
    expect(isBlocked(-0.2, 0, 0.4, [wall])).toBe(true)
    expect(isBlocked(-0.5, 0, 0.4, [wall])).toBe(false)
  })
  it('stops direct movement at the wall boundary', () => {
    expect(slideMove(-2, 0, 3, 0, 0.4, [wall])).toEqual({ x: -2, z: 0 })
  })
  it('allows movement parallel to the wall when one axis is blocked', () => {
    expect(slideMove(-0.5, 0, 0.2, 0.5, 0.4, [wall])).toEqual({ x: -0.5, z: 0.5 })
  })
  it('ignores overhead-only geometry', () => {
    const roof = { ...wall, minY: 4, maxY: 5 }
    expect(isBlocked(0.5, 0, 0.4, [roof])).toBe(false)
  })
})
