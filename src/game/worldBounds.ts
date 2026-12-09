import * as THREE from 'three'
import type { CollisionBounds } from './collision'

/** Build X/Z movement bounds from meshes after refreshing their full parent transform chain. */
export function collisionBoundsForMeshes(root: THREE.Object3D, meshes: readonly THREE.Mesh[]): CollisionBounds[] {
  root.updateWorldMatrix(true, true)
  return meshes.map(mesh => {
    const box = new THREE.Box3().setFromObject(mesh)
    return {
      minX: box.min.x,
      maxX: box.max.x,
      minY: box.min.y,
      maxY: box.max.y,
      minZ: box.min.z,
      maxZ: box.max.z,
    }
  })
}
