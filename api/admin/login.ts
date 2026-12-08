import { db, issueSession, verifyPassword, cookie, clientIpHash, sameOriginJson } from './_lib.js'
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' })
  if (!sameOriginJson(req)) return res.status(403).json({ error: 'Same-origin JSON requests only.' })
  try {
    const store = db(), key = clientIpHash(req), ref = store.doc(`adminRateLimits/${key}`)
    const now = Date.now()
    const allowed = await store.runTransaction(async tx => { const snap=await tx.get(ref);const old=snap.exists?snap.data()!:{};if(old.until>now&&old.failures>=8)return false;tx.set(ref,{failures:old.until>now?(old.failures||0)+1:1,until:old.until>now?old.until:now+15*60*1000},{merge:true});return true })
    if (!allowed) return res.status(429).json({ error: 'Too many attempts. Try again later.' })
    const username=String(req.body?.username||''), password=String(req.body?.password||'')
    if (!process.env.ADMIN_USERNAME || username !== process.env.ADMIN_USERNAME || password.length > 256 || !verifyPassword(password)) return res.status(401).json({error:'Invalid credentials.'})
    await ref.delete()
    res.setHeader('Set-Cookie',cookie(issueSession(),8*60*60))
    return res.status(200).json({ok:true})
  } catch (e:any) { return res.status(503).json({error:e.message||'Admin service unavailable.'}) }
}
