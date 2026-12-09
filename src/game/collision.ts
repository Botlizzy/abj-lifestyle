export type CollisionBounds = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }

export function isBlocked(x: number, z: number, radius: number, boundsList: readonly CollisionBounds[]): boolean {
  for (const bounds of boundsList) {
    if (bounds.minY > 1.95 || bounds.maxY < 0) continue
    const closestX = Math.max(bounds.minX, Math.min(bounds.maxX, x))
    const closestZ = Math.max(bounds.minZ, Math.min(bounds.maxZ, z))
    if ((x - closestX) ** 2 + (z - closestZ) ** 2 < radius ** 2) return true
  }
  return false
}

/** Axis-separated movement prevents tunneling and lets the player slide along walls. */
export function slideMove(x: number, z: number, dx: number, dz: number, radius: number, bounds: readonly CollisionBounds[]) {
  const nextX = x + dx
  if (!isBlocked(nextX, z, radius, bounds)) x = nextX
  const nextZ = z + dz
  if (!isBlocked(x, nextZ, radius, bounds)) z = nextZ
  return { x, z }
}
