import { db, usernameKey, validUsername, sameOriginJson } from '../admin/_lib.js'

export default async function handler(req:any,res:any){
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed.'})
  if(!sameOriginJson(req))return res.status(403).json({error:'Same-origin JSON requests only.'})
  const username=usernameKey(req.body?.username),amount=Number(req.body?.amount),action=String(req.body?.action),requestId=String(req.body?.requestId||'')
  if(!validUsername(username)||!Number.isSafeInteger(amount)||amount<=0||amount>1000000||!['earn','spend'].includes(action)||!/^[a-f0-9-]{36}$/i.test(requestId))return res.status(400).json({error:'Invalid transaction details.'})
  try{
    const store=db(),indexRef=store.doc(`usernames/${username}`),recordRef=store.doc(`playerAdjustments/${requestId}`),ledgerRef=store.doc(`ledger/${requestId}`)
    const result=await store.runTransaction(async tx=>{
      const previous=await tx.get(recordRef);if(previous.exists)return{transactionId:previous.id,duplicate:true,abjTokens:Number(previous.get('newBalance'))}
      const index=await tx.get(indexRef);if(!index.exists)throw new Error('PLAYER_NOT_FOUND')
      const uid=String(index.get('uid')||'');if(!uid)throw new Error('PLAYER_NOT_FOUND')
      const playerRef=store.doc(`players/${uid}`),player=await tx.get(playerRef);if(!player.exists)throw new Error('PLAYER_NOT_FOUND')
      const current=Number(player.get('abjTokens')||0),next=action==='earn'?current+amount:current-amount
      if(!Number.isSafeInteger(current)||current<0||!Number.isSafeInteger(next)||next<0)throw new Error(action==='spend'?'INSUFFICIENT_FUNDS':'BALANCE_RANGE')
      const createdAt=new Date();tx.update(playerRef,{abjTokens:next});tx.create(recordRef,{requestId,uid,username,action,amount,newBalance:next,createdAt});tx.create(ledgerRef,{type:action==='earn'?'JOB_REWARD':'PLAYER_SPEND',uid,username,amount,requestId,createdAt})
      return{transactionId:requestId,duplicate:false,abjTokens:next}
    })
    return res.status(200).json({ok:true,...result})
  }catch(e:any){const known=['PLAYER_NOT_FOUND','INSUFFICIENT_FUNDS','BALANCE_RANGE'].includes(e.message),message=e.message==='PLAYER_NOT_FOUND'?'Player not found.':e.message==='INSUFFICIENT_FUNDS'?'Insufficient ABJ tokens.':e.message==='BALANCE_RANGE'?'Balance limit exceeded.':'Player service is not configured.';return res.status(known?400:503).json({error:message})}
}
