import { randomBytes, scryptSync } from 'node:crypto'
import { stdin, stdout } from 'node:process'
import { emitKeypressEvents } from 'node:readline'
if (!stdin.isTTY) { console.error('Run this command in an interactive terminal.'); process.exit(1) }
emitKeypressEvents(stdin); stdin.setRawMode(true)
stdout.write('Admin password (hidden): ')
let password=''
const value=await new Promise(resolve=>stdin.on('keypress',(s,key)=>{if(key.ctrl&&key.name==='c'){stdin.setRawMode(false);process.exit(130)}if(key.name==='return'){stdin.setRawMode(false);stdout.write('\n');resolve(password)}else if(key.name==='backspace'){password=password.slice(0,-1)}else if(s&&!key.ctrl)password+=s}))
if(String(value).length<14){console.error('Use a unique password of at least 14 characters.');process.exit(1)}
const salt=randomBytes(16).toString('hex')
console.log(`${salt}:${scryptSync(String(value),salt,64).toString('hex')}`)
