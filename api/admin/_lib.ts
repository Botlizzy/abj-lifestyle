import { createHmac, randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto'
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

export function db() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
    if (!raw) throw new Error('Admin backend is not configured (missing Firebase service account).')
    initializeApp({ credential: cert(JSON.parse(raw)) })
  }
  return getFirestore()
}
const secret = () => {
  const value = process.env.ADMIN_SESSION_SECRET
  if (!value || value.length < 32) throw new Error('Admin backend is not configured (session secret must be at least 32 characters).')
  return value
}
export function issueSession() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 8 * 60 * 60 * 1000, nonce: randomBytes(16).toString('hex') })).toString('base64url')
  const sig = createHmac('sha256', secret()).update(payload).digest('base64url')
  return `${payload}.${sig}`
}
export function validSession(req: any) {
  const token = String(req.headers.cookie || '').split(';').map((s:string)=>s.trim()).find((s:string)=>s.startsWith('abj_admin='))?.slice('abj_admin='.length)
  if (!token) return false
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return false
  const expected = createHmac('sha256', secret()).update(payload).digest()
  let actual: Buffer
  try { actual = Buffer.from(signature, 'base64url') } catch { return false }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false
  try { return JSON.parse(Buffer.from(payload,'base64url').toString()).exp > Date.now() } catch { return false }
}
export function verifyPassword(password: string) {
  const stored = process.env.ADMIN_PASSWORD_SCRYPT || ''
  const [salt, hash] = stored.split(':')
  if (!salt || !hash || !/^[a-f0-9]{128}$/i.test(hash)) return false
  const calculated = scryptSync(password, salt, 64).toString('hex')
  return timingSafeEqual(Buffer.from(calculated,'hex'), Buffer.from(hash,'hex'))
}
export function cookie(value: string, maxAge: number) {
  return `abj_admin=${value}; Path=/api/admin; HttpOnly; Secure; SameSite=None; Max-Age=${maxAge}`
}
export function sameOriginJson(req: any) {
  const origin = String(req.headers.origin || '')
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
  return req.headers['content-type']?.toLowerCase().startsWith('application/json') === true && !!origin && !!host && new URL(origin).host === host
}
export const usernameKey = (value: unknown) => String(value ?? '').trim().replace(/^@/, '').toLowerCase()
export const validUsername = (value: string) => /^[a-z0-9_]{3,16}$/.test(value)
export const clientIpHash = (req:any) => createHash('sha256').update(String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0]).digest('hex')
