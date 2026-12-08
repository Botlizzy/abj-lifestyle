import { db, validSession, usernameKey, validUsername, sameOriginJson } from './_lib.js'
export default async function handler(req:any,res:any){
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed.'})
 if(!sameOriginJson(req))return res.status(403).json({error:'Same-origin JSON requests only.'})
 try{
  if(!validSession(req))return res.status(401).json({error:'Admin sign-in required.'})
  const name=usernameKey(req.body?.username), amount=Number(req.body?.amount), action=String(req.body?.action), requestId=String(req.body?.requestId||'')
  if(!validUsername(name)||!Number.isSafeInteger(amount)||amount<=0||!['grant','send'].includes(action))return res.status(400).json({error:'Invalid transaction details.'})
  if(!/^[a-f0-9-]{36}$/i.test(requestId||''))return res.status(400).json({error:'A valid request ID is required.'})
  const store=db(), usernameRef=store.doc(`usernames/${name}`), txRef=store.doc(`adminTransactions/${requestId}`), auditRef=store.collection('adminAudit').doc(requestId), ledgerRef=store.collection('ledger').doc(requestId)
  const transactionId=await store.runTransaction(async tx=>{
   const previous=await tx.get(txRef);if(previous.exists)return previous.id
   const uname=await tx.get(usernameRef);if(!uname.exists)throw new Error('PLAYER_NOT_FOUND')
   const uid=String(uname.get('uid')||'');if(!uid)throw new Error('PLAYER_NOT_FOUND')
   const target=store.doc(`players/${uid}`), targetSnap=await tx.get(target);if(!targetSnap.exists)throw new Error('PLAYER_NOT_FOUND')
   const current=Number(targetSnap.get('abjTokens')||0);if(!Number.isSafeInteger(current)||current<0||current+amount>Number.MAX_SAFE_INTEGER)throw new Error('BALANCE_RANGE')
   let reserveRef:any, reserveSnap:any
   if(action==='send'){reserveRef=store.doc('system/adminReserve');reserveSnap=await tx.get(reserveRef);const reserve=Number(reserveSnap.get('abjTokens')||0);if(reserve<amount)throw new Error('ADMIN_RESERVE_LOW');tx.update(reserveRef,{abjTokens:reserve-amount})}
   const after=current+amount;tx.update(target,{abjTokens:after})
   tx.create(txRef,{requestId,action,username:name,uid,amount,createdAt:new Date(),newBalance:after})
   tx.create(ledgerRef,{type:action==='grant'?'ADMIN_GRANT':'ADMIN_TRANSFER',to:uid,amount,requestId,createdAt:new Date()})
   tx.create(auditRef,{actor:'admin',action,targetUid:uid,username:name,amount,requestId,createdAt:new Date(),sourceIpHash:'redacted'})
   return requestId
  })
  return res.status(200).json({ok:true,transactionId})
 }catch(e:any){const msg=e.message==='PLAYER_NOT_FOUND'?'Player not found.':e.message==='ADMIN_RESERVE_LOW'?'Admin reserve does not have enough tokens.':e.message==='BALANCE_RANGE'?'Balance limit exceeded.':e.message||'Transaction failed.';return res.status(msg==='Transaction failed.'?503:400).json({error:msg})}
}
