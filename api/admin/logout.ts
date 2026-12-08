import { cookie, sameOriginJson } from './_lib.js'
export default function handler(req:any,res:any){if(req.method!=='POST')return res.status(405).json({error:'Method not allowed.'});if(!sameOriginJson(req))return res.status(403).json({error:'Same-origin JSON requests only.'});res.setHeader('Set-Cookie',cookie('',0));return res.status(200).json({ok:true})}
