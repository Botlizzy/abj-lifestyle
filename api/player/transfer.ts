import { db, usernameKey, validUsername, sameOriginJson } from '../admin/_lib.js'

export default async function handler(req:any,res:any){
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed.'})
  if(!sameOriginJson(req))return res.status(403).json({error:'Same-origin JSON requests only.'})
  const sender=usernameKey(req.body?.sender),recipient=usernameKey(req.body?.recipient),amount=Number(req.body?.amount),requestId=String(req.body?.requestId||'')
  if(!validUsername(sender)||!validUsername(recipient)||sender===recipient||!Number.isSafeInteger(amount)||amount<=0||amount>1000000||!/^[a-f0-9-]{36}$/i.test(requestId))return res.status(400).json({error:'Invalid transfer details.'})
  try{
    const store=db(),transferRef=store.doc(`playerTransfers/${requestId}`),ledgerRef=store.doc(`ledger/${requestId}`),senderIndex=store.doc(`usernames/${sender}`),recipientIndex=store.doc(`usernames/${recipient}`)
    const result=await store.runTransaction(async tx=>{
      const prior=await tx.get(transferRef);if(prior.exists)return{transactionId:prior.id,duplicate:true,abjTokens:Number(prior.get('newSenderBalance'))}
      const [senderSnap,recipientSnap]=await Promise.all([tx.get(senderIndex),tx.get(recipientIndex)])
      if(!senderSnap.exists||!recipientSnap.exists)throw new Error('PLAYER_NOT_FOUND')
      const senderUid=String(senderSnap.get('uid')||''),recipientUid=String(recipientSnap.get('uid')||'')
      if(!senderUid||!recipientUid)throw new Error('PLAYER_NOT_FOUND')
      const senderRef=store.doc(`players/${senderUid}`),recipientRef=store.doc(`players/${recipientUid}`)
      const [from,to]=await Promise.all([tx.get(senderRef),tx.get(recipientRef)])
      if(!from.exists||!to.exists)throw new Error('PLAYER_NOT_FOUND')
      const fromBalance=Number(from.get('abjTokens')||0),toBalance=Number(to.get('abjTokens')||0)
      if(!Number.isSafeInteger(fromBalance)||fromBalance<amount)throw new Error('INSUFFICIENT_FUNDS')
      if(!Number.isSafeInteger(toBalance)||toBalance<0||toBalance+amount>Number.MAX_SAFE_INTEGER)throw new Error('BALANCE_RANGE')
      const createdAt=new Date(),request={requestId,type:'PLAYER_TRANSFER',from:senderUid,to:recipientUid,fromUsername:sender,toUsername:recipient,amount,createdAt}
      tx.update(senderRef,{abjTokens:fromBalance-amount});tx.update(recipientRef,{abjTokens:toBalance+amount})
      tx.create(transferRef,{...request,newSenderBalance:fromBalance-amount})
      tx.create(ledgerRef,request)
      return{transactionId:requestId,duplicate:false,abjTokens:fromBalance-amount}
    })
    return res.status(200).json({ok:true,...result})
  }catch(e:any){
    const known=['PLAYER_NOT_FOUND','INSUFFICIENT_FUNDS','BALANCE_RANGE'].includes(e.message)
    const message=e.message==='PLAYER_NOT_FOUND'?'Player not found.':e.message==='INSUFFICIENT_FUNDS'?'Insufficient ABJ tokens.':e.message==='BALANCE_RANGE'?'Balance limit exceeded.':'Player service is not configured.'
    return res.status(known?400:503).json({error:message})
  }
}
