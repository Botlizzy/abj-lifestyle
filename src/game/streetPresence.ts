export type StreetPlayerPose = {
  user_id: string
  username: string
  city: string
  x: number
  z: number
  yaw: number
  seq: number
}

const usernamePattern = /^[A-Za-z0-9_]{3,16}$/
const cityPattern = /^[a-z0-9_-]{1,32}$/

/** Accept only small, bounded, same-city cosmetic pose updates from other players. */
export function validateStreetPlayerPose(value: unknown, selfUserId: string, expectedCity: string): StreetPlayerPose | null {
  if (!value || typeof value !== 'object') return null
  const pose = value as Record<string, unknown>
  if (typeof pose.user_id !== 'string' || pose.user_id.length < 8 || pose.user_id.length > 128 || pose.user_id === selfUserId) return null
  if (typeof pose.username !== 'string' || !usernamePattern.test(pose.username)) return null
  if (typeof pose.city !== 'string' || !cityPattern.test(pose.city) || pose.city !== expectedCity) return null
  if (typeof pose.x !== 'number' || !Number.isFinite(pose.x) || Math.abs(pose.x) > 115) return null
  if (typeof pose.z !== 'number' || !Number.isFinite(pose.z) || Math.abs(pose.z) > 115) return null
  if (typeof pose.yaw !== 'number' || !Number.isFinite(pose.yaw) || Math.abs(pose.yaw) > 1_000) return null
  if (typeof pose.seq !== 'number' || !Number.isSafeInteger(pose.seq) || pose.seq < 0) return null

  const yaw = ((pose.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
  return {
    user_id: pose.user_id,
    username: pose.username,
    city: pose.city,
    x: pose.x,
    z: pose.z,
    yaw,
    seq: pose.seq,
  }
}
