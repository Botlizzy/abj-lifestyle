import { describe, expect, it } from 'vitest'
import { validateStreetPlayerPose } from '../src/game/streetPresence'

const validPose = {
  user_id: 'player-user-123',
  username: 'Street_Player',
  city: 'abuja',
  x: 12.5,
  z: -30,
  yaw: Math.PI * 3,
  seq: 4,
}

describe('street player presence packets', () => {
  it('accepts a valid same-city player pose and normalizes its heading', () => {
    const pose = validateStreetPlayerPose(validPose, 'self-user-123', 'abuja')
    expect(pose).toEqual({ ...validPose, yaw: -Math.PI })
  })

  it('ignores the local player and players in a different city', () => {
    expect(validateStreetPlayerPose(validPose, validPose.user_id, 'abuja')).toBeNull()
    expect(validateStreetPlayerPose(validPose, 'self-user-123', 'lagos')).toBeNull()
  })

  it('rejects malformed identities, usernames, positions, headings, and sequence numbers', () => {
    const invalid = [
      null,
      { ...validPose, user_id: 'x' },
      { ...validPose, username: 'not a username' },
      { ...validPose, x: Infinity },
      { ...validPose, z: 116 },
      { ...validPose, yaw: NaN },
      { ...validPose, seq: -1 },
      { ...validPose, seq: 1.5 },
    ]
    for (const value of invalid) expect(validateStreetPlayerPose(value, 'self-user-123', 'abuja')).toBeNull()
  })
})
