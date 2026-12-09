import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { slideMove } from '../src/game/collision'
import { collisionBoundsForMeshes } from '../src/game/worldBounds'

describe('transformed world collision bounds', () => {
  it('keeps translated home walls solid at the actual home position', () => {
    const scene = new THREE.Scene()
    const home = new THREE.Group()
    home.position.set(43, 0, -38)
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.35, 11.3))
    wall.position.set(-7.32, 0.36 + 3.35 / 2, 0)
    home.add(wall)
    scene.add(home)

    const [bounds] = collisionBoundsForMeshes(scene, [wall])
    expect(bounds).toBeDefined()
    expect(bounds!.minX).toBeCloseTo(43 - 7.32 - 0.175)
    expect(bounds!.minZ).toBeCloseTo(-38 - 5.65)

    const stopped = slideMove(33, -38, 5, 0, 0.38, [bounds!])
    expect(stopped.x).toBeLessThan(bounds!.minX)
    expect(stopped.x).toBeGreaterThan(33)
  })
})
