import './styles/main.css'
import * as THREE from 'three'

const root = document.querySelector<HTMLElement>('#ui')!
const canvas = document.querySelector<HTMLCanvasElement>('#game')!

root.innerHTML = `
  <section class="loader" id="loader"><div class="brand-mark">ABJ</div><h1>ABJ LIFESTYLE</h1><p>Loading Abuja…</p><div class="progress"><i></i></div></section>
  <header class="topbar"><div class="brand"><span class="brand-mark small">A</span><div><b>ABJ LIFESTYLE</b><small>ABUJA · NIGERIA</small></div></div><div class="wallet"><span>ABJ TOKENS</span><strong id="balance">—</strong><small id="economy-state">OFFLINE DEMO</small></div><button class="icon-btn" id="map-button" aria-label="Show district">MAP</button></header>
  <aside class="district-card"><small>YOU ARE IN</small><strong id="district">WUSE</strong><span id="location">City Centre</span></aside>
  <div class="controls-hint"><kbd>W A S D</kbd> move <kbd>E</kbd> interact <kbd>SHIFT</kbd> drive</div>
  <button class="interact" id="interact" hidden>INTERACT</button>
  <section class="welcome" id="welcome"><div class="welcome-card"><div class="eyebrow">A CITY OF POSSIBILITIES</div><h1>Find your<br><em>own way.</em></h1><p>Work, explore and make your name across the capital.</p><div class="origin-grid"><button data-origin="Lapo"><span>01 / THE HUSTLE</span><b>LAPO</b><small>Start in Wuse · build from the ground up</small></button><button data-origin="Nepo"><span>02 / THE LEGACY</span><b>NEPO</b><small>Start in Maitama · enjoy a head start</small></button></div><div class="welcome-foot">Choose your story to step into Abuja</div></div></section>
  <section class="modal" id="panel" hidden><article class="panel-card"><button class="close" id="close-panel">×</button><div class="eyebrow" id="panel-kicker">CITY SERVICE</div><h2 id="panel-title">Welcome</h2><p id="panel-copy"></p><div id="panel-body"></div></article></section>
  <section class="admin-screen" id="admin-screen" hidden><form class="admin-card" id="admin-login"><div class="eyebrow">RESTRICTED AREA</div><h1>Admin access</h1><p>Sign in to manage player balances. Admin credentials are verified only by the configured server.</p><label>Username<input name="username" autocomplete="username" required maxlength="64"></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><button class="primary">SIGN IN</button><p class="form-message" id="admin-message" role="status"></p><a href="/" class="quiet">← Back to game</a></form><div class="admin-card admin-console" id="admin-console" hidden><div class="eyebrow">OWNER CONSOLE</div><h1>ABJ Token control</h1><p>Grants and transfers run on the server and are written to the audit ledger.</p><form id="admin-action"><label>Player username<input name="username" required maxlength="16" pattern="[A-Za-z0-9_]{3,16}"></label><label>Amount<input name="amount" required inputmode="numeric" pattern="[0-9]+"></label><label>Action<select name="action"><option value="grant">Grant new tokens</option><option value="send">Send from admin reserve</option></select></label><button class="primary">SUBMIT TRANSACTION</button></form><p class="form-message" id="action-message" role="status"></p><button class="quiet" id="admin-logout">Sign out</button></div></section>
  <footer class="footer"><span>ABUJA IS YOURS TO DISCOVER</span><button id="jobs-button">JOB BOARD</button><a href="/admin" id="admin-link">ADMIN</a></footer>
`

const scene = new THREE.Scene()
scene.background = new THREE.Color('#8fc7d5')
scene.fog = new THREE.Fog('#8fc7d5', 90, 260)
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 500)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
renderer.setSize(innerWidth, innerHeight)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.08
scene.add(new THREE.HemisphereLight('#e5f6ff', '#63604b', 2.1))
const sun = new THREE.DirectionalLight('#fff0cf', 3.2)
sun.position.set(-40, 70, 35); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); scene.add(sun)
const mat = (color: string, roughness = 0.82) => new THREE.MeshStandardMaterial({ color, roughness })
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat('#c7b68f'))
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground)
const roadMat = mat('#42464a'), grass = mat('#697d52')
function box(x:number,y:number,z:number,w:number,h:number,d:number,m:THREE.Material, cast=true) {const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y+h/2,z);o.castShadow=cast;o.receiveShadow=true;scene.add(o);return o}
// A readable mini-city grid: avenues, planted medians and distinct low-rise blocks.
for(let i=-4;i<=4;i++){
 const p=i*24
 const horizontal=new THREE.Mesh(new THREE.PlaneGeometry(600, i%2===0?10:7),roadMat); horizontal.rotation.x=-Math.PI/2;horizontal.position.set(0,.025,p);scene.add(horizontal)
 const vertical=new THREE.Mesh(new THREE.PlaneGeometry(i%2===0?10:7,600),roadMat); vertical.rotation.x=-Math.PI/2;vertical.position.set(p,.026,0);scene.add(vertical)
 for(let j=-4;j<=4;j++){
  if((i+j)%3===0){const x=p+(i%2?12:-12),z=j*24+(j%2?12:-12);box(x,.04,z,5,.08,12,grass,false);for(let t=0;t<3;t++){box(x-1.4+t*1.4,.12,z-3+t*3,.22,1,.22,mat('#654834'));const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.8,1),mat('#3d684b'));crown.position.set(x-1.4+t*1.4,1.35,z-3+t*3);crown.castShadow=true;scene.add(crown)}}
  const bx=p+(i%2?12:-12),bz=j*24+(j%2?12:-12);const tall=(Math.sin(i*8+j*5)+1)/2
  const h=4+Math.round(tall*19),w=8+(Math.abs(j)%2)*3,d=8+(Math.abs(i)%2)*4
  const palette=['#e6d4b7','#c4c9c2','#d7b991','#b6c6bf','#e4dfd0','#c3a582']
  box(bx,0,bz,w,h,d,mat(palette[Math.abs(i*7+j*3)%palette.length]))
  box(bx,h,bz,w*.92,.22,d*.92,mat('#696d67'))
  if(h>15)box(bx+w*.26,h+.22,bz-d*.18,w*.18,1.1,d*.18,mat('#e1a542'))
 }
}
// City center landmark and a small terminal-like structure near Airport Road.
box(0,0,0,11,17,10,mat('#c8b99d'));box(0,17,0,8,.35,7,mat('#bd8239'));box(0,17.35,0,.55,5,.55,mat('#816c4b'))
box(-72,0,72,26,5,13,mat('#e3d6be'));box(-72,5,72,28,.35,15,mat('#60787b'))
const avatar = new THREE.Group(); scene.add(avatar)
const body = new THREE.Mesh(new THREE.CapsuleGeometry(.42,.75,4,8),mat('#e07b45'));body.position.y=1.02;body.castShadow=true;avatar.add(body)
const head = new THREE.Mesh(new THREE.SphereGeometry(.29,16,12),mat('#7a4b32'));head.position.y=1.72;head.castShadow=true;avatar.add(head)
const car = new THREE.Group();scene.add(car)
const carBody=new THREE.Mesh(new THREE.BoxGeometry(2.2,.65,4.1),mat('#df9b3d'));carBody.position.y=.85;carBody.castShadow=true;car.add(carBody)
const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.65,.6,2),mat('#5b7376'));cabin.position.set(0,1.4,-.15);cabin.castShadow=true;car.add(cabin)
for(const x of [-1.1,1.1]) for(const z of [-1.35,1.35]){const wh=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.18,12),mat('#272a2a'));wh.rotation.z=Math.PI/2;wh.position.set(x,.42,z);car.add(wh)}
car.visible=false
const labels:THREE.Sprite[]=[]
function label(text:string, x:number,z:number,color='#f6efe0') {const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d')!;ctx.fillStyle='rgba(22,35,39,.72)';ctx.roundRect(4,10,504,108,28);ctx.fill();ctx.font='700 42px system-ui';ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(text,256,78);const tex=new THREE.CanvasTexture(c);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));s.scale.set(14,3.5,1);s.position.set(x,14,z);scene.add(s);labels.push(s)}
label('WUSE · CITY CENTRE',-32,20);label('MAITAMA · THE HILLS',40,-42);label('CBD · CAPITAL DISTRICT',5,58);label('AIRPORT ROAD',-68,32)
const places=[{name:'Wuse Job Exchange',x:-18,z:8,kind:'job'},{name:'City Clinic',x:26,z:14,kind:'clinic'},{name:'Skyline Lounge',x:38,z:-14,kind:'club'},{name:'Maitama Residences',x:43,z:-38,kind:'home'},{name:'Airport Terminal',x:-72,z:68,kind:'travel'}]
for(const p of places){const marker=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.3,20),mat(p.kind==='job'?'#d99d45':'#638e83'));marker.position.set(p.x,.2,p.z);marker.castShadow=true;scene.add(marker);const beacon=new THREE.Mesh(new THREE.ConeGeometry(.28,.7,10),mat('#ffe0a1'));beacon.position.set(p.x,.75,p.z);scene.add(beacon)}
const districts=[{name:'WUSE',x:0,z:0,r:65},{name:'MAITAMA',x:40,z:-40,r:55},{name:'CBD',x:0,z:60,r:55},{name:'AIRPORT ROAD',x:-70,z:65,r:50}]
let active=false,driving=false,origin='',tokens=0,position=new THREE.Vector3(-8,0,0),yaw=0,nearby:typeof places[number]|null=null
const keys=new Set<string>()
addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if(e.key===' '||e.key.startsWith('Arrow'))e.preventDefault();if(e.key.toLowerCase()==='e')interact()})
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
const bal=document.querySelector('#balance')!, dist=document.querySelector('#district')!, loc=document.querySelector('#location')!, inter=document.querySelector<HTMLButtonElement>('#interact')!
function openPanel(title:string,kicker:string,copy:string,body=''){document.querySelector('#panel-title')!.textContent=title;document.querySelector('#panel-kicker')!.textContent=kicker;document.querySelector('#panel-copy')!.textContent=copy;document.querySelector('#panel-body')!.innerHTML=body;document.querySelector('#panel')!.removeAttribute('hidden')}
function interact(){if(!active)return;if(nearby){if(nearby.kind==='job'){openPanel('A day’s work','JOB BOARD','Choose a shift. Earnings are disabled in this browser-only demo until the server economy is configured.','<div class="job-row"><b>Market delivery</b><span>30 min · Wuse</span><button data-job="delivery">VIEW SHIFT</button></div><div class="job-row"><b>City shuttle driver</b><span>45 min · CBD</span><button data-job="shuttle">VIEW SHIFT</button></div><small class="notice">ABJ Tokens are server-authoritative. No client-side balance changes are enabled.</small>')} else if(nearby.kind==='clinic')openPanel('City Clinic','HEALTH SERVICES','A safe place to recover. Purchases will be available when the protected player economy is connected.');else if(nearby.kind==='club')openPanel('Skyline Lounge','NIGHTLIFE','Meet the city after dark. This venue is part of the exploration prototype.');else if(nearby.kind==='home')openPanel('Maitama Residences','PROPERTY','Your next address is waiting. Property ownership needs the configured backend.');else openPanel('Airport Terminal','TRAVEL','Travel between cities is coming soon. The Abuja prototype is your starting point.');return}if(!driving){driving=true;car.visible=true;avatar.visible=false;car.position.copy(position);openPanel('City ride','VEHICLE','You are in a city car. Hold SHIFT and use WASD to drive. Press E near a service marker to interact.')}else{driving=false;car.visible=false;avatar.visible=true;openPanel('On foot','VEHICLE','You left the car. Explore the avenues and visit marked services.')}}
inter.addEventListener('click',interact)
document.querySelector('#close-panel')!.addEventListener('click',()=>document.querySelector('#panel')!.setAttribute('hidden',''))
document.querySelector('#map-button')!.addEventListener('click',()=>openPanel('Your Abuja map','CITY GUIDE','Explore Wuse, Maitama, CBD and Airport Road. Look for the amber markers around the city.','<div class="district-list">WUSE <span>Markets · jobs · city life</span><br>MAITAMA <span>Homes · cafés · hills</span><br>CBD <span>Business · public services</span><br>AIRPORT ROAD <span>Terminal · long-distance travel</span></div>'))
document.querySelector('#jobs-button')!.addEventListener('click',()=>{nearby=places[0];interact()})
document.querySelectorAll<HTMLButtonElement>('[data-origin]').forEach(b=>b.addEventListener('click',()=>{origin=b.dataset.origin!;tokens=0;bal.textContent='CONNECT BACKEND';active=true;position.set(origin==='Nepo'?40: -8,0,origin==='Nepo'?-40:0);avatar.position.copy(position);document.querySelector('#welcome')!.setAttribute('hidden','');document.querySelector('#loader')!.classList.add('done');document.querySelector('#economy-state')!.textContent='BACKEND NOT CONNECTED';openPanel(`Welcome to ${origin==='Nepo'?'Maitama':'Wuse'}`,`${origin.toUpperCase()} ORIGIN`,origin==='Nepo'?'A comfortable start in the hills. Your secure account and token balance will appear once the backend is configured.':'A room in Wuse, a city full of opportunity. Your secure account and token balance will appear once the backend is configured.','<small class="notice">This demo does not issue, store or transfer currency in the browser.</small>')}))

// Admin UI is intentionally connected only to the trusted server API. Missing backend = no access.
const adminScreen=document.querySelector<HTMLElement>('#admin-screen')!
if(location.pathname==='/admin'||location.hash==='#admin'){adminScreen.hidden=false;document.querySelector('#welcome')!.setAttribute('hidden','');document.querySelector('.topbar')!.setAttribute('hidden','');document.querySelector('.footer')!.setAttribute('hidden','');document.querySelector('.district-card')!.setAttribute('hidden','');document.querySelector('.controls-hint')!.setAttribute('hidden','')}
const login=document.querySelector<HTMLFormElement>('#admin-login')!
login.addEventListener('submit',async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(login));const msg=document.querySelector('#admin-message')!;msg.textContent='Checking with secure server…';try{const r=await fetch('/api/admin/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});const j=await r.json();if(!r.ok)throw Error(j.error||'Admin service is not configured.');login.hidden=true;document.querySelector('#admin-console')!.removeAttribute('hidden')}catch(err){msg.textContent=(err as Error).message;login.reset()}})
document.querySelector<HTMLFormElement>('#admin-action')!.addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget as HTMLFormElement,msg=document.querySelector('#action-message')!,data=Object.fromEntries(new FormData(form));msg.textContent='Submitting…';try{const r=await fetch('/api/admin/transaction',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...data,requestId:crypto.randomUUID()})});const j=await r.json();if(!r.ok)throw Error(j.error||'Transaction failed.');msg.textContent=`Recorded · ${j.transactionId}`}catch(err){msg.textContent=(err as Error).message}})
document.querySelector('#admin-logout')!.addEventListener('click',async()=>{await fetch('/api/admin/logout',{method:'POST'});location.reload()})

const clock=new THREE.Clock()
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))}
addEventListener('resize',resize)
function frame(){requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.05);if(active){const speed=driving?14:5.4, forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),right=new THREE.Vector3(forward.z,0,-forward.x);let f=Number(keys.has('w'))-Number(keys.has('s')),side=Number(keys.has('d'))-Number(keys.has('a'));if(driving){if(f||side)yaw+=side*dt*1.35;position.addScaledVector(forward,f*speed*dt)}else{position.addScaledVector(forward,f*speed*dt);position.addScaledVector(right,side*speed*dt);if(side||f)yaw=Math.atan2(side,-f)+yaw*.96}position.x=Math.max(-115,Math.min(115,position.x));position.z=Math.max(-115,Math.min(115,position.z));if(driving){car.position.copy(position);car.rotation.y=yaw}else{avatar.position.copy(position);avatar.rotation.y=yaw}const desired=position.clone().add(new THREE.Vector3(Math.sin(yaw)*-8,6,Math.cos(yaw)*-8));camera.position.lerp(desired,.08);camera.lookAt(position.x,2,position.z);nearby=null;for(const p of places){if(position.distanceTo(new THREE.Vector3(p.x,0,p.z))<5){nearby=p;break}}inter.hidden=!nearby;inter.textContent=nearby?`E · ${nearby.name.toUpperCase()}`:'E · ENTER / EXIT CAR';const d=districts.find(d=>Math.hypot(position.x-d.x,position.z-d.z)<d.r)||districts[0];dist.textContent=d.name;loc.textContent=nearby?.name||'Abuja, Nigeria'}else{const t=clock.elapsedTime*.035;camera.position.set(Math.sin(t)*80,45,Math.cos(t)*80);camera.lookAt(0,4,0)}renderer.render(scene,camera)}
frame()
if(import.meta.env.DEV){void Promise.all([import('../scripts/manus-tuning/adapter.js'),import('./game/tuning')]).then(async([adapter,{tuning}])=>{await adapter.registerGameTuning(tuning)}).catch(()=>{})}
setTimeout(()=>document.querySelector('#loader')?.classList.add('done'),500)
; (window as any).__game={scene,renderer,avatar,car,get state(){return{active,driving,origin,position:position.toArray(),tokens}}}
