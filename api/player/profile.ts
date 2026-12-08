import { randomUUID } from 'node:crypto'
import { db, usernameKey, validUsername, sameOriginJson } from '../admin/_lib.js'

export default async function handler(req:any,res:any){
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed.'})
  if(!sameOriginJson(req))return res.status(403).json({error:'Same-origin JSON requests only.'})
  const username=usernameKey(req.body?.username)
  if(!validUsername(username))return res.status(400).json({error:'Use a 3–16 character username with letters, numbers or underscore.'})
  try{
    const store=db(),usernameRef=store.doc(`usernames/${username}`)
    const profile=await store.runTransaction(async tx=>{
      const existing=await tx.get(usernameRef)
      if(existing.exists){
        const uid=String(existing.get('uid')||'');if(!uid)throw new Error('PROFILE_INVALID')
        const playerRef=store.doc(`players/${uid}`),player=await tx.get(playerRef)
        if(!player.exists)throw new Error('PROFILE_INVALID')
        return{uid,tokens:Number(player.get('abjTokens')||0),created:false}
      }
      const uid=randomUUID(),playerRef=store.doc(`players/${uid}`),createdAt=new Date()
      tx.create(playerRef,{username,abjTokens:500,createdAt})
      tx.create(usernameRef,{uid,createdAt})
      return{uid,tokens:500,created:true}
    })
    if(!Number.isSafeInteger(profile.tokens)||profile.tokens<0)throw new Error('BALANCE_INVALID')
    return res.status(200).json({ok:true,username,abjTokens:profile.tokens,created:profile.created})
  }catch(e:any){
    const message=e.message==='PROFILE_INVALID'?'Player profile is inconsistent. Contact support.':'Player service is not configured.'
    return res.status(503).json({error:message})
  }
}
