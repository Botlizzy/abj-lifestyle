import './styles/main.css'
import * as THREE from 'three'
import { slideMove } from './game/collision'
import { keyboardMovementInput, localInputToWorld } from './game/movement'
import { collisionBoundsForMeshes } from './game/worldBounds'
import { validateChatMessage } from './game/chat'
import { validateStreetPlayerPose, type StreetPlayerPose } from './game/streetPresence'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  CLOTHING_ITEMS,
  FLIGHT_DESTINATIONS,
  FLIGHT_PRICES,
  HOME_DECOR_ITEMS,
  GROCERY_ITEMS,
  HOME_COLOR_ITEMS,
  flightItemCode,
  type FlightClass,
  type LifestyleItem,
} from './game/lifestyleCatalog'
import {
  ABUJA_AIRPORT_POSITION,
  buildStarterHome,
  createAirplane,
  HOME_POSITION,
} from './game/lifestyleScene'

const root = document.querySelector<HTMLElement>('#ui')!
const canvas = document.querySelector<HTMLCanvasElement>('#game')!

root.innerHTML = `
  <section class="loader" id="loader"><div class="brand-mark">ABJ</div><h1>ABJ LIFESTYLE</h1><p>Loading Abuja…</p><div class="progress"><i></i></div></section>
  <header class="topbar"><div class="brand"><span class="brand-mark small">A</span><div><b>ABJ LIFESTYLE</b><small>ABUJA · NIGERIA</small></div></div><div class="wallet"><span>ABJ TOKENS</span><strong id="balance">—</strong><small id="economy-state">UNAVAILABLE · SIGN IN</small></div><button class="icon-btn phone-button" id="phone-button" aria-label="Open phone">▣ PHONE</button><button class="icon-btn" id="send-button" hidden>SEND</button><button class="icon-btn" id="map-button" aria-label="Show district">MAP</button></header>
  <aside class="district-card"><small>YOU ARE IN</small><strong id="district">WUSE</strong><span id="location">City Centre</span><small id="street-online" aria-live="polite">0 PLAYERS ON STREET</small><small id="waypoint-status" hidden></small></aside>
  <div class="wallet-notifications" id="wallet-notifications" aria-live="polite" aria-atomic="false"></div>
  <div class="controls-hint"><kbd>W A S D</kbd> / arrows move <kbd>E</kbd> interact · drag the left stick; swipe right side to orbit camera</div>
  <div class="touch-pad" id="touch-controls" hidden aria-label="Analog movement controls"><label class="speed-control" for="movement-speed"><span>SPEED <b id="speed-value">55%</b></span><input id="movement-speed" type="range" min="25" max="100" value="55" step="5" aria-label="Movement speed"></label><div class="joystick-base" id="joystick-base" role="application" aria-label="Move with analog joystick"><div class="joystick-knob" id="joystick-knob"></div></div></div>
  <button class="interact" id="interact" hidden>INTERACT</button>
  <section class="welcome" id="welcome"><form class="welcome-card auth-card" id="auth-form" novalidate><div class="eyebrow">A CITY OF POSSIBILITIES</div><h1>Find your<br><em>own way.</em></h1><p>Work, explore and make your name across the capital.</p><div class="auth-mode"><button type="button" data-auth-mode="signin" class="selected">SIGN IN</button><button type="button" data-auth-mode="signup">CREATE ACCOUNT</button></div><label class="auth-field username-field" id="signup-username-field" hidden>USERNAME<input id="auth-username" name="username" maxlength="16" pattern="[A-Za-z0-9_]{3,16}" autocomplete="username"></label><label class="auth-field origin-field" id="signup-origin-field" hidden>CHOOSE YOUR ORIGIN<select name="origin" id="auth-origin"><option value="Lapo">Lapo · Wuse</option><option value="Nepo">Nepo · Maitama</option></select></label><label class="auth-field">EMAIL<input id="auth-email" name="email" type="email" autocomplete="email" required></label><label class="auth-field">PASSWORD<div class="password-entry"><input id="auth-password" name="password" type="password" autocomplete="current-password" required><button type="button" class="password-toggle" data-password-toggle="auth-password" aria-pressed="false">SHOW PASSWORD</button></div></label><button class="primary auth-submit" id="auth-submit">SIGN IN</button><button type="button" class="forgot-password" id="forgot-password">FORGOT PASSWORD?</button><p class="form-message" id="auth-message" role="status" aria-live="polite"></p><div class="welcome-foot">Secure account required · ABJ tokens are managed by the game service</div></form></section><section class="welcome" id="password-recovery-screen" hidden><form class="welcome-card auth-card" id="password-recovery-form"><div class="eyebrow">ACCOUNT RECOVERY</div><h1>Choose a<br><em>new password.</em></h1><p>Set a new password for your ABJ Lifestyle account.</p><label class="auth-field">NEW PASSWORD<div class="password-entry"><input id="recovery-password" name="password" type="password" autocomplete="new-password" required><button type="button" class="password-toggle" data-password-toggle="recovery-password" aria-pressed="false">SHOW PASSWORD</button></div></label><label class="auth-field">CONFIRM PASSWORD<div class="password-entry"><input id="recovery-confirm" name="confirm" type="password" autocomplete="new-password" required><button type="button" class="password-toggle" data-password-toggle="recovery-confirm" aria-pressed="false">SHOW PASSWORD</button></div></label><button class="primary auth-submit">UPDATE PASSWORD</button><p class="form-message" id="recovery-message" role="status" aria-live="polite"></p></form></section>
  <section class="modal" id="panel" hidden><article class="panel-card" id="panel-card"><div class="phone-grabber" aria-hidden="true"></div><button class="close" id="close-panel" aria-label="Close">×</button><div class="eyebrow" id="panel-kicker">CITY SERVICE</div><h2 id="panel-title">Welcome</h2><p id="panel-copy"></p><div id="panel-body"></div></article></section>
  <section class="admin-screen" id="admin-screen" hidden><form class="admin-card" id="admin-login"><div class="eyebrow">RESTRICTED AREA</div><h1>Admin access</h1><p>Sign in with your account. Authorization is checked by the database.</p><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<div class="password-entry"><input id="admin-password" name="password" type="password" autocomplete="current-password" required><button type="button" class="password-toggle" data-password-toggle="admin-password" aria-pressed="false">SHOW PASSWORD</button></div></label><button class="primary">SIGN IN</button><p class="form-message" id="admin-message" role="status"></p><a href="/" class="quiet">← Back to game</a></form><div class="admin-card admin-console" id="admin-console" hidden><div class="eyebrow">OWNER CONSOLE</div><h1>ABJ Admin</h1><p id="admin-identity"></p><nav class="admin-tabs"><button type="button" class="selected" data-admin-tab="wallet">TOKEN CONTROL</button><button type="button" data-admin-tab="users">USERS</button></nav><section id="admin-wallet-tab"><form id="admin-action"><label>Player username<input name="username" required maxlength="16" pattern="[A-Za-z0-9_]{3,16}"></label><label>Amount<input name="amount" required type="number" min="1" step="1" inputmode="numeric"></label><label>Action<select name="action"><option value="grant">Grant new tokens</option><option value="send">Send from admin account</option></select></label><button class="primary">SUBMIT TRANSACTION</button></form><p class="form-message" id="action-message" role="status"></p></section><section id="admin-users-tab" hidden><div class="users-toolbar"><label>Find player<input id="admin-user-search" type="search" maxlength="32" placeholder="Search username"></label><button type="button" class="primary" id="admin-users-refresh">REFRESH</button></div><p class="notice" id="admin-users-status" role="status">Users load only for a database-verified admin.</p><div class="admin-users-list" id="admin-users-list"></div><div class="admin-users-pagination"><button type="button" id="admin-users-prev" disabled>PREVIOUS</button><span id="admin-users-page">Page 1</span><button type="button" id="admin-users-next" disabled>NEXT</button></div></section><button class="quiet" id="admin-logout">Sign out</button></div></section>
  <footer class="footer"><span>ABUJA IS YOURS TO DISCOVER</span><button id="footer-home">HOME</button><button id="footer-map">MAP</button><button id="footer-phone">PHONE</button><button id="jobs-button">JOBS</button></footer>
`

const scene = new THREE.Scene()
scene.background = new THREE.Color('#8fc7d5')
scene.fog = new THREE.Fog('#8fc7d5', 90, 260)
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 500)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
const isTouchDevice = matchMedia('(pointer: coarse)').matches
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouchDevice ? 1.25 : 1.75))
renderer.setSize(innerWidth, innerHeight)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.08
scene.add(new THREE.HemisphereLight('#e5f6ff', '#63604b', 2.1))
const sun = new THREE.DirectionalLight('#fff0cf', 3.2)
sun.position.set(-40, 70, 35)
sun.castShadow = true
sun.shadow.mapSize.set(isTouchDevice ? 512 : 1024, isTouchDevice ? 512 : 1024)
scene.add(sun)
const mat = (color: string, roughness = 0.82) => new THREE.MeshStandardMaterial({ color, roughness })
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat('#c7b68f'))
ground.rotation.x = -Math.PI / 2
ground.receiveShadow = true
scene.add(ground)
const solidMeshes: THREE.Mesh[] = []
const roadMat = mat('#42464a')
const grass = mat('#697d52')
function box(x: number, y: number, z: number, w: number, h: number, d: number, material: THREE.Material, cast = true) {
  const object = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
  object.position.set(x, y + h / 2, z)
  object.castShadow = cast
  object.receiveShadow = true
  scene.add(object)
  if (h >= 1) solidMeshes.push(object)
  return object
}

// Abuja-inspired streets use shoulder strips, painted lanes and marked pedestrian crossings.
function roadSurface(horizontal: boolean, center: number, width: number, material: THREE.Material) {
  const sidewalkWidth = 1.0
  for (const side of [-1, 1]) {
    const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(horizontal ? 600 : sidewalkWidth, horizontal ? sidewalkWidth : 600), mat('#b7b3a5', 0.95))
    sidewalk.rotation.x = -Math.PI / 2
    sidewalk.position.set(horizontal ? 0 : center + side * (width / 2 + sidewalkWidth / 2), 0.018, horizontal ? center + side * (width / 2 + sidewalkWidth / 2) : 0)
    sidewalk.receiveShadow = true
    scene.add(sidewalk)
  }
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(horizontal ? 600 : width, horizontal ? width : 600), material)
  asphalt.rotation.x = -Math.PI / 2
  asphalt.position.set(horizontal ? 0 : center, 0.025, horizontal ? center : 0)
  asphalt.receiveShadow = true
  scene.add(asphalt)

  const positions: number[] = []
  const colors: number[] = []
  const white = new THREE.Color('#eee9d9')
  const amber = new THREE.Color('#e4b63f')
  function stripe(start: number, end: number, offset: number, crossWidth: number, color: THREE.Color) {
    const a = offset - crossWidth / 2
    const b = offset + crossWidth / 2
    const vertices = horizontal
      ? [[start, 0.043, center + a], [end, 0.043, center + a], [end, 0.043, center + b], [start, 0.043, center + b]]
      : [[center + a, 0.043, start], [center + b, 0.043, start], [center + b, 0.043, end], [center + a, 0.043, end]]
    for (const index of [0, 1, 2, 0, 2, 3]) {
      const vertex = vertices[index]!
      positions.push(vertex[0]!, vertex[1]!, vertex[2]!)
      colors.push(color.r, color.g, color.b)
    }
  }
  // Solid white edge lines, a double-amber centre line, and broken white lane guides.
  for (const side of [-1, 1]) stripe(-300, 300, side * (width / 2 - 0.36), 0.13, white)
  for (const side of [-1, 1]) stripe(-300, 300, side * 0.11, 0.09, amber)
  for (const side of [-1, 1]) {
    const laneOffset = side * Math.min(1.35, width * 0.23)
    for (let start = -300; start < 300; start += 9) stripe(start, Math.min(start + 4.2, 300), laneOffset, 0.12, white)
  }
  // Zebra bars at the street-grid intersections, spaced so they remain readable at a distance.
  for (let crossing = -4; crossing <= 4; crossing += 1) {
    for (let bar = -2; bar <= 2; bar += 1) {
      const start = crossing * 24 + bar * 0.82 - 0.18
      stripe(start, start + 0.36, 0, width - 0.9, white)
    }
  }
  const paintGeometry = new THREE.BufferGeometry()
  paintGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  paintGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const paint = new THREE.Mesh(paintGeometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }))
  paint.frustumCulled = true
  scene.add(paint)
}
for (let i = -4; i <= 4; i += 1) {
  const p = i * 24
  const roadWidth = i % 2 === 0 ? 10 : 7
  roadSurface(true, p, roadWidth, roadMat)
  roadSurface(false, p, roadWidth, roadMat)
  for (let j = -4; j <= 4; j += 1) {
    if ((i + j) % 3 === 0) {
      const x = p + (i % 2 ? 12 : -12)
      const z = j * 24 + (j % 2 ? 12 : -12)
      box(x, 0.04, z, 5, 0.08, 12, grass, false)
      for (let t = 0; t < 3; t += 1) {
        box(x - 1.4 + t * 1.4, 0.12, z - 3 + t * 3, 0.22, 1, 0.22, mat('#654834'))
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 1), mat('#3d684b'))
        crown.position.set(x - 1.4 + t * 1.4, 1.35, z - 3 + t * 3)
        crown.castShadow = true
        scene.add(crown)
      }
    }
    const bx = p + (i % 2 ? 12 : -12)
    const bz = j * 24 + (j % 2 ? 12 : -12)
    const height = 4 + Math.round(((Math.sin(i * 8 + j * 5) + 1) / 2) * 19)
    const width = 8 + (Math.abs(j) % 2) * 3
    const depth = 8 + (Math.abs(i) % 2) * 4
    const palette = ['#e6d4b7', '#c4c9c2', '#d7b991', '#b6c6bf', '#e4dfd0', '#c3a582']
    box(bx, 0, bz, width, height, depth, mat(palette[Math.abs(i * 7 + j * 3) % palette.length]!))
    box(bx, height, bz, width * 0.92, 0.22, depth * 0.92, mat('#696d67'))
    if (height > 15) box(bx + width * 0.26, height + 0.22, bz - depth * 0.18, width * 0.18, 1.1, depth * 0.18, mat('#e1a542'))
  }
}

// A few readable landmarks and places make the prototype feel like a small city, not a live map.
box(0, 0, 0, 11, 17, 10, mat('#c8b99d'))
box(0, 17, 0, 8, 0.35, 7, mat('#bd8239'))
box(0, 17.35, 0, 0.55, 5, 0.55, mat('#816c4b'))
box(-72, 0, 72, 26, 5, 13, mat('#e3d6be'))
box(-72, 5, 72, 28, 0.35, 15, mat('#60787b'))
// Event hall, Wuse home-and-hardware shop, clothing shop, and a small park.
box(18, 0, 52, 20, 5, 13, mat('#d5c6a8'))
box(18, 5, 52, 22, 0.35, 15, mat('#9a6948'))
box(-36, 0, 24, 15, 6, 11, mat('#d8c49d'))
box(10, 0, -26, 13, 7, 10, mat('#7e9989'))
const parkPatch = new THREE.Mesh(new THREE.PlaneGeometry(30, 25), grass)
parkPatch.rotation.x = -Math.PI / 2
parkPatch.position.set(-48, 0.04, -24)
scene.add(parkPatch)
for (let i = 0; i < 7; i += 1) {
  const angle = i * 2.4
  const x = -48 + Math.cos(angle) * (7 + (i % 3) * 3)
  const z = -24 + Math.sin(angle) * (6 + (i % 2) * 3)
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.7, 7), mat('#654834'))
  trunk.position.set(x, 0.9, z)
  scene.add(trunk)
  solidMeshes.push(trunk)
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 1), mat('#3e7951'))
  leaves.position.set(x, 2.2, z)
  leaves.castShadow = true
  scene.add(leaves)
}

// Three-step cel shading keeps the player readable against the detailed city scene.
const toonRamp = new THREE.DataTexture(new Uint8Array([
  58, 58, 58, 255,
  142, 142, 142, 255,
  238, 238, 238, 255,
]), 3, 1, THREE.RGBAFormat)
toonRamp.magFilter = THREE.NearestFilter
toonRamp.minFilter = THREE.NearestFilter
toonRamp.generateMipmaps = false
toonRamp.needsUpdate = true
const toon = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: toonRamp })

// The slightly oversized head, clear face and bold colors give the player a friendly cartoon look.
const avatar = new THREE.Group()
scene.add(avatar)
const skinMat = toon('#91563d')
const shirtMat = toon('#ec7541')
const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.78, 6, 12), shirtMat)
body.position.y = 1.03
body.castShadow = true
avatar.add(body)
const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.24, 10), skinMat)
neck.position.y = 1.56
avatar.add(neck)
const head = new THREE.Mesh(new THREE.SphereGeometry(0.39, 18, 14), skinMat)
head.scale.set(0.97, 1.06, 0.91)
head.position.y = 1.84
head.castShadow = true
avatar.add(head)
const eyeMat = toon('#241a17')
const eyeWhite = toon('#fff2dd')
const eyeGlintMat = toon('#ffffff')
for (const x of [-0.105, 0.105]) {
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.071, 12, 10), eyeWhite)
  eye.position.set(x * 1.2, 1.91, 0.338)
  avatar.add(eye)
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), eyeMat)
  pupil.position.set(x * 1.2, 1.908, 0.397)
  avatar.add(pupil)
  const glint = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), eyeGlintMat)
  glint.position.set(x * 1.2 - 0.012, 1.932, 0.422)
  avatar.add(glint)
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.032, 0.045), toon('#39251f'))
  brow.position.set(x * 1.2, 2.015, 0.34)
  avatar.add(brow)
}
const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), toon('#a76c50'))
nose.position.set(0, 1.81, 0.391)
avatar.add(nose)
const smileCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.105, 1.735, 0.337),
  new THREE.Vector3(0, 1.705, 0.35),
  new THREE.Vector3(0.105, 1.735, 0.337),
])
const smile = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 10, 0.012, 6, false), toon('#482820'))
avatar.add(smile)
for (const side of [-1, 1]) {
  const ear = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), skinMat)
  ear.scale.set(0.65, 1, 0.7)
  ear.position.set(side * 0.34, 1.83, 0.01)
  avatar.add(ear)
}
const hairMat = toon('#211d1b')
const hair = new THREE.Mesh(new THREE.SphereGeometry(0.39, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), hairMat)
hair.position.y = 1.99
avatar.add(hair)
for (const x of [-0.19, -0.095, 0, 0.095, 0.19]) {
  const curl = new THREE.Mesh(new THREE.SphereGeometry(0.105, 9, 7), hairMat)
  curl.position.set(x, 2.16 - Math.abs(x) * 0.18, 0.055)
  avatar.add(curl)
}
const crownMaterial = new THREE.MeshStandardMaterial({ color: '#f4c542', metalness: 0.72, roughness: 0.28 })
const crownGroup = new THREE.Group()
crownGroup.name = 'leaderboardCrown'
crownGroup.visible = false
const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.1, 20), crownMaterial)
crownBand.position.y = 2.3
crownBand.castShadow = true
crownGroup.add(crownBand)
for (let i = 0; i < 5; i += 1) {
  const angle = (i / 5) * Math.PI * 2
  const point = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.23, 5), crownMaterial)
  point.position.set(Math.cos(angle) * 0.25, 2.43, Math.sin(angle) * 0.25)
  point.castShadow = true
  crownGroup.add(point)
}
avatar.add(crownGroup)
const shirtMark = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.5, 0.045), toon('#f2ca76'))
shirtMark.position.set(0, 1.02, 0.37)
avatar.add(shirtMark)
const arms: THREE.Group[] = []
const legs: THREE.Group[] = []
for (const side of [-1, 1]) {
  const arm = new THREE.Group()
  arm.name = side < 0 ? 'remoteArmLeft' : 'remoteArmRight'
  arm.position.set(side * 0.43, 1.32, 0)
  const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.48, 5, 8), skinMat)
  upperArm.position.y = -0.32
  upperArm.castShadow = true
  arm.add(upperArm)
  const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.126, 0.25, 5, 8), shirtMat)
  sleeve.position.y = -0.16
  sleeve.castShadow = true
  arm.add(sleeve)
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), skinMat)
  hand.position.y = -0.68
  arm.add(hand)
  for (let finger = 0; finger < 3; finger += 1) {
    const digit = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.11, 3, 6), skinMat)
    digit.position.set((finger - 1) * 0.055, -0.79, 0.035)
    arm.add(digit)
  }
  avatar.add(arm)
  arms.push(arm)

  const leg = new THREE.Group()
  leg.name = side < 0 ? 'remoteLegLeft' : 'remoteLegRight'
  leg.position.set(side * 0.19, 0.68, 0)
  const trousers = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.45, 5, 8), toon('#31525a'))
  trousers.position.y = -0.28
  trousers.castShadow = true
  leg.add(trousers)
  const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.17, 0.46), toon('#f0e7d6'))
  shoe.position.set(0, -0.58, 0.12)
  shoe.castShadow = true
  leg.add(shoe)
  avatar.add(leg)
  legs.push(leg)
}
const avatarShadow = new THREE.Mesh(new THREE.CircleGeometry(0.72, 24), new THREE.MeshBasicMaterial({ color: '#28362f', transparent: true, opacity: 0.27 }))
avatarShadow.rotation.x = -Math.PI / 2
avatarShadow.position.y = 0.025
avatar.add(avatarShadow)
const avatarBeacon = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.045, 6, 24), new THREE.MeshBasicMaterial({ color: '#f4c56c' }))
avatarBeacon.name = 'avatarBeacon'
avatarBeacon.rotation.x = Math.PI / 2
avatarBeacon.position.y = 0.06
avatar.add(avatarBeacon)

const car = new THREE.Group()
scene.add(car)
const carBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 4.1), mat('#df9b3d'))
carBody.position.y = 0.85
carBody.castShadow = true
car.add(carBody)
const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.6, 2), mat('#5b7376'))
cabin.position.set(0, 1.4, -0.15)
cabin.castShadow = true
car.add(cabin)
for (const x of [-1.1, 1.1]) for (const z of [-1.35, 1.35]) {
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.18, 12), mat('#272a2a'))
  wheel.rotation.z = Math.PI / 2
  wheel.position.set(x, 0.42, z)
  car.add(wheel)
}
car.visible = false

const labels: THREE.Sprite[] = []
function label(text: string, x: number, z: number, color = '#f6efe0') {
  const textureCanvas = document.createElement('canvas')
  textureCanvas.width = 512
  textureCanvas.height = 128
  const context = textureCanvas.getContext('2d')!
  context.fillStyle = 'rgba(22,35,39,.72)'
  context.roundRect(4, 10, 504, 108, 28)
  context.fill()
  context.font = '700 42px system-ui'
  context.textAlign = 'center'
  context.fillStyle = color
  context.fillText(text, 256, 78)
  const texture = new THREE.CanvasTexture(textureCanvas)
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }))
  sprite.scale.set(14, 3.5, 1)
  sprite.position.set(x, 14, z)
  scene.add(sprite)
  labels.push(sprite)
}
label('WUSE · CITY CENTRE', -32, 20)
label('MAITAMA · THE HILLS', 40, -42)
label('CBD · CAPITAL DISTRICT', 5, 58)
label('AIRPORT ROAD', -68, 32)
label('JABI LAKE PARK', -48, -24, '#dbefc9')
label('CAPITAL EVENTS HALL', 18, 52, '#f3d99a')

const home = buildStarterHome(scene, mat)
// Refresh parent transforms before measuring translated house walls and city geometry.
const collisionBounds = collisionBoundsForMeshes(scene, [...solidMeshes, ...home.solids])
const airplane = createAirplane(mat)
airplane.group.position.set(ABUJA_AIRPORT_POSITION.x - 9, 1.8, ABUJA_AIRPORT_POSITION.z - 10)
airplane.group.rotation.y = Math.PI
scene.add(airplane.group)

export type PlaceKind = 'job' | 'clinic' | 'club' | 'home' | 'airport' | 'park' | 'event' | 'hardware' | 'clothing'
type Place = { name: string; x: number; z: number; kind: PlaceKind; cityCode?: string }
const places: Place[] = [
  { name: 'Wuse Job Exchange', x: -18, z: 8, kind: 'job' },
  { name: 'City Clinic', x: 26, z: 14, kind: 'clinic' },
  { name: 'Skyline Lounge', x: 38, z: -14, kind: 'club' },
  { name: 'Your Maitama Home', x: HOME_POSITION.x, z: HOME_POSITION.z + 4, kind: 'home' },
  { name: 'Abuja Airport Terminal', x: ABUJA_AIRPORT_POSITION.x, z: ABUJA_AIRPORT_POSITION.z, kind: 'airport', cityCode: 'abuja' },
  { name: 'Jabi Lake Park', x: -48, z: -24, kind: 'park' },
  { name: 'Capital Events Pavilion', x: 18, z: 52, kind: 'event' },
  { name: 'Wuse Hardware & Home Store', x: -36, z: 24, kind: 'hardware' },
  { name: 'Wuse Style House', x: 10, z: -26, kind: 'clothing' },
  ...FLIGHT_DESTINATIONS.map(destination => ({ name: `${destination.name} Airport`, x: destination.x, z: destination.z, kind: 'airport' as const, cityCode: destination.code })),
]
const placeColors: Record<PlaceKind, string> = {
  job: '#d99d45', clinic: '#638e83', club: '#a76f9f', home: '#c98053', airport: '#507e95',
  park: '#51885b', event: '#b3774e', hardware: '#8e7651', clothing: '#8a6579',
}
for (const place of places) {
  const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 20), mat(placeColors[place.kind]))
  marker.position.set(place.x, 0.2, place.z)
  marker.castShadow = true
  scene.add(marker)
  const beacon = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 10), mat('#ffe0a1'))
  beacon.position.set(place.x, 0.75, place.z)
  scene.add(beacon)
}
const districts = [
  { name: 'WUSE', x: 0, z: 0, r: 65 },
  { name: 'MAITAMA', x: 40, z: -40, r: 55 },
  { name: 'CBD', x: 0, z: 60, r: 55 },
  { name: 'AIRPORT ROAD', x: -70, z: 65, r: 50 },
]

let active = false
let driving = false
let origin = ''
let tokens = 0
let position = new THREE.Vector3(-8, 0, 0)
let yaw = 0
// Keep the follow-camera heading independent from avatar facing; tying them together
// makes held analog input rotate its own basis and can spin the camera indefinitely.
let cameraYaw = 0
let cameraPitch = 0
let cameraPointer: number | null = null
let cameraLastPointer = { x: 0, y: 0 }
let nearby: Place | null = null
type HomeInteraction = typeof home.interactions[number]
let nearbyHomeInteraction: HomeInteraction | null = null
let resting: 'chair' | 'bed' | null = null
let mapWaypoint: Place | null = null
const waypointLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#f3b341', transparent: true, opacity: 0.86 }))
waypointLine.visible = false
scene.add(waypointLine)
let currentCity = 'abuja'
let inventory: Record<string, number> = {}
let homePlacements: Record<string, Array<{x:number;z:number}>> = (() => { try { return JSON.parse(localStorage.getItem('abj-home-placements') || '{}') } catch { return {} } })()
let localPlayers: Array<{name:string;style:string}> = (() => { try { const v=JSON.parse(localStorage.getItem('abj-local-players')||'null'); return Array.isArray(v)&&v.length===2?v:[{name:'Player 1',style:'Explorer'},{name:'Player 2',style:'Builder'}] } catch { return [{name:'Player 1',style:'Explorer'},{name:'Player 2',style:'Builder'}] } })()
let equippedOutfit = 'starter'
let homeColor = 'sand'
const needs = { hunger: 82, energy: 88, fun: 74, social: 65, hygiene: 91, bladder: 54 }
let flightState: { from: THREE.Vector3; to: THREE.Vector3; elapsed: number; landingCity: string } | null = null
const keys = new Set<string>()
const touchMove = { x: 0, y: 0 }
let joystickPointer: number | null = null
let moveSpeedScale = 0.55

type PlayerProfile = { id: string; username: string; origin: string; abj_tokens: number; created_at?: string }
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
const supabase: SupabaseClient | null = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null
let currentUser: { id: string; email?: string } | null = null
let playerProfile: PlayerProfile | null = null
let playerLeaderboardRank: number | null = null
let authMode: 'signin' | 'signup' = 'signin'
let recoveryInProgress = new URLSearchParams(location.hash.slice(1)).get('type') === 'recovery'
let realtimeChannel: any = null
let walletNotificationChannel: any = null
let streetChannel: any = null
let streetRoomCity: string | null = null
let streetChannelReady = false
let streetSequence = 0
let lastStreetBroadcastAt = 0
const streetSessionId = globalThis.crypto?.randomUUID?.() || `tab-${Math.random().toString(36).slice(2)}`
type RemoteStreetPlayer = {
  root: THREE.Group
  avatar: THREE.Group
  target: THREE.Vector3
  yaw: number
  sequence: number
  lastSeenAt: number
  moving: boolean
  shirtMaterial: THREE.Material
  nameTag: THREE.Sprite
  leftArm: THREE.Object3D | null
  rightArm: THREE.Object3D | null
  leftLeg: THREE.Object3D | null
  rightLeg: THREE.Object3D | null
}
const remoteStreetPlayers = new Map<string, RemoteStreetPlayer>()
const seenWalletNotificationIds = new Set<string>()
type ChatRow = { id: number | string; user_id: string; recipient_id?: string | null; username: string; body: string; created_at: string }
type ChatTarget = { id: string; username: string }
let activeChatTarget: ChatTarget | null = null
let liveChatChannel: any = null
let chatHistoryLoading = false
let pendingChatRows: ChatRow[] = []
const seenChatMessageIds = new Set<string>()

const balanceEl = document.querySelector<HTMLElement>('#balance')!
const districtEl = document.querySelector<HTMLElement>('#district')!
const locationEl = document.querySelector<HTMLElement>('#location')!
const interactButton = document.querySelector<HTMLButtonElement>('#interact')!
const panel = document.querySelector<HTMLElement>('#panel')!
const panelBody = document.querySelector<HTMLElement>('#panel-body')!
function setEconomyState(text: string) { document.querySelector<HTMLElement>('#economy-state')!.textContent = text }
function refreshWallet() {
  balanceEl.textContent = playerProfile ? `${tokens.toLocaleString()} ABJ` : '—'
  document.querySelector<HTMLButtonElement>('#send-button')!.toggleAttribute('hidden', !playerProfile)
}
function openPanel(title: string, kicker: string, copy: string, body = '') {
  stopLiveChat()
  const card = document.querySelector('#panel-card')!
  card.classList.remove('map-card', 'phone-card', 'stats-card')
  panel.classList.remove('phone-mode')
  card.classList.toggle('map-card', title === 'Abuja, on Google Maps')
  document.querySelector('#panel-title')!.textContent = title
  document.querySelector('#panel-kicker')!.textContent = kicker
  document.querySelector('#panel-copy')!.textContent = copy
  panelBody.innerHTML = body
  panel.removeAttribute('hidden')
}
function setAuthMessage(message: string) { document.querySelector<HTMLElement>('#auth-message')!.textContent = message }
function authErrorMessage(error: unknown): string {
  const authError = error as { code?: string; message?: string }
  const message = authError?.message ?? 'Authentication failed.'
  if (authError?.code === 'over_email_send_rate_limit' || /email.{0,20}rate limit|rate limit.{0,20}email/i.test(message)) {
    return 'Supabase email sending is rate-limited (the built-in sender allows 2 emails per hour). This usually affects account creation or verification email, not password sign-in. Wait for the quota window or ask the project owner to configure custom SMTP; repeated retries will not help.'
  }
  if (authError?.code === 'email_not_confirmed') return 'Verify your email using the message already sent, then sign in.'
  if (authError?.code === 'invalid_credentials') return 'Email or password is incorrect. If this is a new account, verify the email first.'
  return message
}
function switchAuthMode(mode: 'signin' | 'signup') {
  authMode = mode
  const signup = mode === 'signup'
  document.querySelector('#signup-username-field')!.toggleAttribute('hidden', !signup)
  document.querySelector('#signup-origin-field')!.toggleAttribute('hidden', !signup)
  const username = document.querySelector<HTMLInputElement>('#auth-username')!
  username.required = signup
  document.querySelector('#auth-submit')!.textContent = signup ? 'CREATE ACCOUNT' : 'SIGN IN'
  document.querySelectorAll<HTMLButtonElement>('[data-auth-mode]').forEach(button => button.classList.toggle('selected', button.dataset.authMode === mode))
  document.querySelector<HTMLInputElement>('#auth-password')!.autocomplete = signup ? 'new-password' : 'current-password'
  setAuthMessage('')
}
function showWelcome(message = '') {
  document.querySelector<HTMLElement>('#password-recovery-screen')!.hidden = true
  active = false
  playerProfile = null
  currentUser = null
  playerLeaderboardRank = null
  crownGroup.visible = false
  tokens = 0
  inventory = {}
  equippedOutfit = 'starter'
  homeColor = 'sand'
  home.setWallColor(HOME_COLOR_ITEMS[0]!.color)
  applyOutfit(equippedOutfit)
  refreshWallet()
  setEconomyState(supabase ? 'CONNECTED · SIGN IN' : 'UNAVAILABLE · CONFIG MISSING')
  document.querySelector('#welcome')!.removeAttribute('hidden')
  setAuthMessage(message)
}
async function fetchProfile(id: string): Promise<PlayerProfile> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('profiles').select('id,username,origin,abj_tokens').eq('id', id).single()
  if (error) throw new Error(`Could not load player profile: ${error.message}`)
  if (!data || typeof data.username !== 'string' || !Number.isFinite(Number(data.abj_tokens))) throw new Error('Player profile is missing required username or token balance fields.')
  return data as PlayerProfile
}
async function loadProfile(id: string) {
  const profile = await fetchProfile(id)
  playerProfile = profile
  origin = profile.origin
  tokens = Number(profile.abj_tokens)
  refreshWallet()
  setEconomyState('CONNECTED · SIGNED IN')
  return profile
}
function setPlayerLeaderboardRank(entries: any[]) {
  const ownRow = playerProfile && entries.find(entry => typeof entry?.username === 'string' && entry.username.toLowerCase() === playerProfile!.username.toLowerCase())
  playerLeaderboardRank = ownRow ? (Number(ownRow.rank) || entries.indexOf(ownRow) + 1) : null
  crownGroup.visible = playerLeaderboardRank !== null && playerLeaderboardRank <= 3
  crownMaterial.color.set(playerLeaderboardRank === 2 ? '#c7d0d6' : playerLeaderboardRank === 3 ? '#c7864b' : '#f4c542')
}
async function refreshPlayerCrown() {
  if (!currentUser || !supabase) { setPlayerLeaderboardRank([]); return }
  try {
    const { data, error } = await supabase.rpc('get_top_players')
    if (error) throw error
    setPlayerLeaderboardRank(Array.isArray(data) ? data : [])
  } catch (error) {
    console.warn('Could not refresh leaderboard crown:', error)
    setPlayerLeaderboardRank([])
  }
}
function startGame(profile: PlayerProfile) {
  Object.assign(needs, { hunger: 82, energy: 88, fun: 74, social: 65, hygiene: 91, bladder: 54 })
  resting = null
  yaw = 0
  origin = profile.origin
  active = true
  document.querySelector<HTMLElement>('#touch-controls')!.hidden = false
  currentCity = 'abuja'
  flightState = null
  driving = false
  car.visible = false
  avatar.visible = true
  position.set(HOME_POSITION.x, 0, HOME_POSITION.z + 2.2)
  avatar.position.copy(position)
  document.querySelector('#welcome')!.setAttribute('hidden', '')
  document.querySelector('#loader')!.classList.add('done')
  setEconomyState('CONNECTED · SIGNED IN')
  subscribeLeaderboard()
  subscribeWalletNotifications()
  startStreetPresence()
  void refreshPlayerCrown()
  void refreshLifestyleInventory().catch(error => console.warn('Lifestyle inventory is unavailable:', error))
}
async function enterWithUser(user: { id: string; email?: string }) {
  currentUser = user
  try {
    const access = await runRpc('get_abj_account_access_status') as { allowed?: boolean; message?: string }
    if (access?.allowed === false) {
      await supabase?.auth.signOut()
      throw new Error(access.message || 'This ABJ Lifestyle account is currently suspended.')
    }
    const profile = await loadProfile(user.id)
    startGame(profile)
    setAuthMessage('')
  } catch (error) {
    active = false
    playerProfile = null
    currentUser = null
    tokens = 0
    refreshWallet()
    setEconomyState('UNAVAILABLE · PROFILE ERROR')
    document.querySelector('#welcome')!.removeAttribute('hidden')
    setAuthMessage((error as Error).message)
  }
}
function subscribeLeaderboard() {
  if (!supabase || realtimeChannel) return
  try {
    realtimeChannel = supabase.channel('abj-profile-leaderboard').on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
      void refreshPlayerCrown()
      const leaderboard = document.querySelector('#leaderboard-rows')
      if (leaderboard && !panel.hidden) void loadLeaderboard()
    }).subscribe()
  } catch { realtimeChannel = null }
}
function unsubscribeLeaderboard() {
  if (supabase && realtimeChannel) {
    void supabase.removeChannel(realtimeChannel)
    realtimeChannel = null
  }
}
function updateStreetPlayerCount() {
  const count = document.querySelector<HTMLElement>('#street-online')
  if (count) count.textContent = `${remoteStreetPlayers.size} ${remoteStreetPlayers.size === 1 ? 'PLAYER' : 'PLAYERS'} ON STREET`
}
function removeRemoteStreetPlayer(userId: string) {
  const player = remoteStreetPlayers.get(userId)
  if (!player) return
  scene.remove(player.root)
  player.shirtMaterial.dispose()
  const nameMaterial = player.nameTag.material as THREE.SpriteMaterial
  nameMaterial.map?.dispose()
  nameMaterial.dispose()
  remoteStreetPlayers.delete(userId)
  updateStreetPlayerCount()
}
function createRemoteStreetPlayer(pose: StreetPlayerPose): RemoteStreetPlayer | null {
  if (remoteStreetPlayers.size >= 24) return null
  const palette = ['#547fa8', '#96664f', '#6f8a55', '#9a668c', '#4c8e88', '#bb8243']
  const colorIndex = Array.from(pose.user_id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % palette.length
  const rootGroup = new THREE.Group()
  const remoteAvatar = new THREE.Group()
  const shirtMaterial = toon(palette[colorIndex]!)
  const remoteBox = (geometry: THREE.BufferGeometry, material: THREE.Material, y: number) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.y = y
    remoteAvatar.add(mesh)
    return mesh
  }
  remoteBox(new THREE.CapsuleGeometry(0.35, 0.72, 4, 8), shirtMaterial, 1.04)
  remoteBox(new THREE.CylinderGeometry(0.13, 0.16, 0.2, 8), skinMat, 1.55)
  remoteBox(new THREE.SphereGeometry(0.34, 10, 8), skinMat, 1.84)
  remoteBox(new THREE.SphereGeometry(0.36, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), hairMat, 2.01)
  const leftArm = new THREE.Group(); leftArm.name = 'remoteArmLeft'; leftArm.position.set(-0.4, 1.31, 0)
  const rightArm = new THREE.Group(); rightArm.name = 'remoteArmRight'; rightArm.position.set(0.4, 1.31, 0)
  for (const arm of [leftArm, rightArm]) {
    const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.53, 4, 7), skinMat)
    limb.position.y = -0.31
    arm.add(limb)
    remoteAvatar.add(arm)
  }
  const leftLeg = new THREE.Group(); leftLeg.name = 'remoteLegLeft'; leftLeg.position.set(-0.17, 0.68, 0)
  const rightLeg = new THREE.Group(); rightLeg.name = 'remoteLegRight'; rightLeg.position.set(0.17, 0.68, 0)
  for (const leg of [leftLeg, rightLeg]) {
    const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.45, 4, 7), toon('#31525a'))
    limb.position.y = -0.26
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.38), toon('#f0e7d6'))
    shoe.position.set(0, -0.55, 0.1)
    leg.add(limb, shoe)
    remoteAvatar.add(leg)
  }
  const leftEye = remoteBox(new THREE.SphereGeometry(0.035, 6, 5), eyeWhite, 1.87)
  leftEye.position.x = -0.1; leftEye.position.z = 0.3
  const rightEye = remoteBox(new THREE.SphereGeometry(0.035, 6, 5), eyeWhite, 1.87)
  rightEye.position.x = 0.1; rightEye.position.z = 0.3

  const tagCanvas = document.createElement('canvas')
  tagCanvas.width = 384
  tagCanvas.height = 80
  const context = tagCanvas.getContext('2d')!
  context.fillStyle = 'rgba(22,35,39,.82)'
  context.roundRect(5, 5, 374, 70, 22)
  context.fill()
  context.font = '700 34px system-ui'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = '#fff1c7'
  context.fillText(pose.username, 192, 40, 350)
  const texture = new THREE.CanvasTexture(tagCanvas)
  const nameTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }))
  nameTag.scale.set(3.7, 0.78, 1)
  nameTag.position.y = 2.85
  rootGroup.add(remoteAvatar, nameTag)
  rootGroup.position.set(pose.x, 0, pose.z)
  scene.add(rootGroup)
  const player: RemoteStreetPlayer = {
    root: rootGroup, avatar: remoteAvatar, target: new THREE.Vector3(pose.x, 0, pose.z), yaw: pose.yaw,
    sequence: pose.seq, lastSeenAt: performance.now(), moving: false, shirtMaterial, nameTag,
    leftArm, rightArm, leftLeg, rightLeg,
  }
  remoteStreetPlayers.set(pose.user_id, player)
  updateStreetPlayerCount()
  return player
}
function applyStreetPose(value: unknown, city = streetRoomCity) {
  if (!currentUser || !city) return
  const pose = validateStreetPlayerPose(value, currentUser.id, city)
  if (!pose) return
  let player = remoteStreetPlayers.get(pose.user_id)
  if (!player) player = createRemoteStreetPlayer(pose) || undefined
  if (!player) return
  if (pose.seq <= player.sequence) {
    player.lastSeenAt = performance.now()
    return
  }
  const nextPosition = new THREE.Vector3(pose.x, 0, pose.z)
  player.moving = player.target.distanceToSquared(nextPosition) > 0.0004
  player.target.copy(nextPosition)
  player.yaw = pose.yaw
  player.sequence = pose.seq
  player.lastSeenAt = performance.now()
}
function syncStreetPresence(channel: any, city: string) {
  const present = new Set<string>()
  const state = channel.presenceState() as Record<string, unknown>
  for (const value of Object.values(state)) {
    if (!Array.isArray(value)) continue
    for (const presence of value) {
      const pose = validateStreetPlayerPose(presence, currentUser?.id || '', city)
      if (!pose) continue
      present.add(pose.user_id)
      applyStreetPose(pose, city)
    }
  }
  for (const userId of remoteStreetPlayers.keys()) if (!present.has(userId)) removeRemoteStreetPlayer(userId)
  updateStreetPlayerCount()
}
function sendStreetPose() {
  if (!streetChannelReady || !streetChannel || !currentUser || !playerProfile || !streetRoomCity || !active || flightState) return
  const pose: StreetPlayerPose = {
    user_id: currentUser.id,
    username: playerProfile.username,
    city: streetRoomCity,
    x: THREE.MathUtils.clamp(position.x, -115, 115),
    z: THREE.MathUtils.clamp(position.z, -115, 115),
    yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)),
    seq: ++streetSequence,
  }
  void streetChannel.send({ type: 'broadcast', event: 'player_position', payload: pose }).then((result: { error?: unknown }) => {
    if (result?.error) console.warn('Could not update your street position:', result.error)
  }).catch((error: unknown) => console.warn('Street position update failed:', error))
}
function stopStreetPresence() {
  streetChannelReady = false
  streetRoomCity = null
  if (supabase && streetChannel) void supabase.removeChannel(streetChannel)
  streetChannel = null
  for (const userId of [...remoteStreetPlayers.keys()]) removeRemoteStreetPlayer(userId)
  updateStreetPlayerCount()
}
function startStreetPresence() {
  if (!supabase || !currentUser || !playerProfile || !active || flightState) return
  if (streetChannel && streetRoomCity === currentCity) return
  stopStreetPresence()
  const city = currentCity
  const channel = supabase.channel(`abj-street-${city}`, { config: { presence: { key: `${currentUser.id}:${streetSessionId}` }, broadcast: { self: false } } })
    .on('presence', { event: 'sync' }, () => syncStreetPresence(channel, city))
    .on('broadcast', { event: 'player_position' }, ({ payload }: { payload: unknown }) => applyStreetPose(payload, city))
  streetChannel = channel
  streetRoomCity = city
  streetSequence = 0
  lastStreetBroadcastAt = 0
  channel.subscribe((status: string) => {
    if (streetChannel !== channel) return
    if (status === 'SUBSCRIBED') {
      streetChannelReady = true
      const initialPose: StreetPlayerPose = { user_id: currentUser!.id, username: playerProfile!.username, city, x: position.x, z: position.z, yaw, seq: streetSequence }
      void Promise.resolve(channel.track(initialPose)).then(() => {
        if (streetChannel === channel) sendStreetPose()
      }).catch((error: unknown) => console.warn('Could not join the street presence:', error))
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      streetChannelReady = false
      console.warn(`Street presence is unavailable (${status}); check the existing Supabase Realtime connection.`)
    }
  })
}
function updateRemoteStreetPlayers(dt: number, now: number) {
  for (const [userId, player] of remoteStreetPlayers) {
    if (now - player.lastSeenAt > 6_000) { removeRemoteStreetPlayer(userId); continue }
    const error = player.root.position.distanceTo(player.target)
    if (error > 7) player.root.position.copy(player.target)
    else player.root.position.lerp(player.target, 1 - Math.exp(-12 * dt))
    const angleDelta = Math.atan2(Math.sin(player.yaw - player.root.rotation.y), Math.cos(player.yaw - player.root.rotation.y))
    player.root.rotation.y += angleDelta * (1 - Math.exp(-12 * dt))
    const stride = player.moving ? Math.sin(now * 0.009) * 0.42 : 0
    if (player.leftLeg) player.leftLeg.rotation.x = stride
    if (player.rightLeg) player.rightLeg.rotation.x = -stride
    if (player.leftArm) player.leftArm.rotation.x = -stride * 0.72
    if (player.rightArm) player.rightArm.rotation.x = stride * 0.72
  }
}
function showIncomingTransferNotification(senderUsername: string, amount: number) {
  const container = document.querySelector<HTMLElement>('#wallet-notifications')
  if (!container) return
  const toast = document.createElement('div')
  toast.className = 'wallet-notification'
  toast.setAttribute('role', 'status')
  const mark = setText(toast, 'span', 'wallet-notification-mark', 'ABJ')
  mark.setAttribute('aria-hidden', 'true')
  setText(toast, 'span', 'wallet-notification-copy', `You have received ${amount.toLocaleString()} ABJ tokens from ${senderUsername}.`)
  container.append(toast)
  window.setTimeout(() => {
    toast.classList.add('is-leaving')
    window.setTimeout(() => toast.remove(), 350)
  }, 6500)
  while (container.childElementCount > 4) container.firstElementChild?.remove()
}
function subscribeWalletNotifications() {
  if (!supabase || !currentUser || walletNotificationChannel) return
  const recipientId = currentUser.id
  const channel = supabase.channel(`abj-wallet-notifications-${recipientId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'abj_transfer_notifications', filter: `recipient_id=eq.${recipientId}` }, payload => {
      const notification = payload.new as { id?: number | string; recipient_id?: string; sender_username?: string; amount?: number | string }
      if (notification.recipient_id !== currentUser?.id || typeof notification.sender_username !== 'string') return
      const id = String(notification.id ?? '')
      const amount = Number(notification.amount)
      if (!id || seenWalletNotificationIds.has(id) || !Number.isSafeInteger(amount) || amount <= 0) return
      seenWalletNotificationIds.add(id)
      if (seenWalletNotificationIds.size > 100) seenWalletNotificationIds.delete(seenWalletNotificationIds.values().next().value!)
      showIncomingTransferNotification(notification.sender_username, amount)
    })
  walletNotificationChannel = channel
  channel.subscribe((status: string) => {
    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') console.warn('Incoming ABJ notifications are unavailable; check the transfer-notification migration and Realtime settings.')
  })
}
function unsubscribeWalletNotifications() {
  if (supabase && walletNotificationChannel) void supabase.removeChannel(walletNotificationChannel)
  walletNotificationChannel = null
}
async function runRpc(name: string, args: Record<string, unknown> = {}) {
  if (!supabase || !currentUser) throw new Error('Sign in with a configured Supabase account before using this feature.')
  if (name !== 'get_abj_account_access_status') {
    const { data: access, error: accessError } = await supabase.rpc('get_abj_account_access_status')
    if (accessError) throw new Error(`Account access check failed: ${accessError.message}`)
    if (access?.allowed === false) {
      const message = access.message || 'This ABJ Lifestyle account is currently suspended.'
      await signOut(message)
      throw new Error(message)
    }
  }
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw new Error(error.message || `${name} failed.`)
  return data
}
class BalanceRefreshError extends Error {}
async function syncAfterTransaction() {
  if (!currentUser) throw new Error('Your session is no longer available. Sign in again.')
  try {
    const profile = await loadProfile(currentUser.id)
    await refreshPlayerCrown()
    if (!panel.hidden && document.querySelector('#leaderboard-rows')) void loadLeaderboard()
    return profile
  } catch (error) {
    playerProfile = null
    tokens = 0
    refreshWallet()
    setEconomyState('UNAVAILABLE · BALANCE REFRESH ERROR')
    throw new BalanceRefreshError((error as Error).message)
  }
}
function requestId() { return crypto.randomUUID() }
function setText(parent: Element, tag: string, className: string, text: string) {
  const element = document.createElement(tag)
  if (className) element.className = className
  element.textContent = text
  parent.append(element)
  return element
}
function applyOutfit(code: string) {
  const outfit = CLOTHING_ITEMS.find(item => item.code === code)
  const shirt = body.material as THREE.MeshToonMaterial
  shirt.color.set(outfit?.color ?? '#ec7541')
  shirtMark.material && ((shirtMark.material as THREE.MeshToonMaterial).color.set(outfit?.secondaryColor ?? '#f2ca76'))
  for (const leg of legs) {
    const trousers = leg.children[0] as THREE.Mesh
    ;(trousers.material as THREE.MeshToonMaterial).color.set(outfit?.secondaryColor ?? '#31525a')
  }
}
async function refreshLifestyleInventory() {
  const data = await runRpc('get_abj_lifestyle_inventory') as { items?: Array<{ item_code: string; quantity: number }>; equipped_outfit?: string; home_color?: string }
  inventory = Object.fromEntries((Array.isArray(data?.items) ? data.items : []).map(item => [item.item_code, Math.max(0, Number(item.quantity) || 0)]))
  equippedOutfit = typeof data?.equipped_outfit === 'string' ? data.equipped_outfit : 'starter'
  homeColor = typeof data?.home_color === 'string' ? data.home_color : 'sand'
  applyOutfit(equippedOutfit)
  const color = HOME_COLOR_ITEMS.find(item => item.code === `home_color_${homeColor}`)?.color || HOME_COLOR_ITEMS[0]!.color
  home.setWallColor(color)
  home.render(inventory, HOME_DECOR_ITEMS, homePlacements)
}
function showWallet() {
  openPanel('ABJ Wallet', 'PLAYER-TO-PLAYER TRANSFERS', 'Send ABJ Tokens to another player by username. Self-transfers are blocked; the authenticated database verifies each transfer.')
  if (!playerProfile) { setText(panelBody, 'p', 'notice', 'Sign in to use your wallet.'); return }
  const form = document.createElement('form')
  form.id = 'transfer-form'
  form.className = 'transfer-form'
  form.innerHTML = '<label>Recipient username<input name="recipient" required minlength="3" maxlength="16" pattern="[A-Za-z0-9_]{3,16}" placeholder="PlayerName"></label><label>Amount<input name="amount" required type="number" min="1" step="1" inputmode="numeric" placeholder="100"></label><button class="primary">SEND ABJ TOKENS</button><p id="transfer-message" class="form-message" role="status"></p>'
  panelBody.append(form)
  setText(panelBody, 'small', 'notice', `Available balance: ${tokens.toLocaleString()} ABJ. The server verifies the recipient and balance.`)
}
const jobOffers = [
  { code: 'market_delivery', title: 'Market delivery', detail: 'Quick task · Wuse', reward: 125 },
  { code: 'city_shuttle_driver', title: 'City shuttle driver', detail: 'Driving task · CBD', reward: 200 },
]
function showJobs() {
  openPanel('Pick up a shift', 'JOB BOARD', 'Complete a listed shift to request its server-validated reward.')
  if (!playerProfile) { setText(panelBody, 'p', 'notice', 'Sign in to take a job.'); return }
  for (const job of jobOffers) {
    const row = document.createElement('div')
    row.className = 'job-row'
    setText(row, 'b', '', job.title)
    setText(row, 'span', '', `${job.detail} · ${job.reward} ABJ`)
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.jobCode = job.code
    button.textContent = `COMPLETE · ${job.reward}`
    row.append(button)
    panelBody.append(row)
  }
}
function showLeaderboard() {
  openPanel('Richest in Abuja', 'TOP 50 LEADERBOARD', 'Live rankings from the database.')
  const controls = document.createElement('div')
  controls.className = 'leaderboard-toolbar'
  const refresh = document.createElement('button')
  refresh.type = 'button'
  refresh.id = 'leaderboard-refresh'
  refresh.className = 'primary'
  refresh.textContent = 'REFRESH'
  controls.append(refresh)
  panelBody.append(controls)
  const state = setText(panelBody, 'p', 'leaderboard-state', 'Loading live rankings…')
  state.id = 'leaderboard-state'
  const rows = document.createElement('div')
  rows.id = 'leaderboard-rows'
  rows.className = 'leaderboard-rows'
  panelBody.append(rows)
  void loadLeaderboard()
}
async function loadLeaderboard() {
  const state = document.querySelector<HTMLElement>('#leaderboard-state')
  const rows = document.querySelector<HTMLElement>('#leaderboard-rows')
  if (!state || !rows) return
  state.textContent = 'Loading live rankings…'
  rows.replaceChildren()
  if (!supabase) { state.textContent = 'Leaderboard unavailable: Supabase is not configured.'; return }
  try {
    const { data, error } = await supabase.rpc('get_top_players')
    if (error) throw new Error(error.message)
    if (!Array.isArray(data)) throw new Error('Leaderboard response was not a ranked row list.')
    setPlayerLeaderboardRank(data)
    if (!data.length) { state.textContent = 'No ranked players yet.'; return }
    state.textContent = `Showing ${Math.min(data.length, 50)} of the top 50 players.`
    data.slice(0, 50).forEach((entry: any, index: number) => {
      const row = document.createElement('div')
      const rank = Number(entry?.rank) || index + 1
      row.className = `ranked-row${rank <= 3 ? ` medal-${rank}` : ''}`
      const rankEl = setText(row, 'span', 'rank-number', String(rank).padStart(2, '0'))
      if (rank === 1) rankEl.setAttribute('aria-label', 'Gold medal')
      else if (rank === 2) rankEl.setAttribute('aria-label', 'Silver medal')
      else if (rank === 3) rankEl.setAttribute('aria-label', 'Bronze medal')
      setText(row, 'strong', 'rank-name', `${rank <= 3 ? '♛ ' : ''}${typeof entry?.username === 'string' ? entry.username : 'Unknown player'}`)
      setText(row, 'span', 'rank-balance', `${Number(entry?.abj_tokens || 0).toLocaleString()} ABJ`)
      rows.append(row)
    })
  } catch (error) { state.textContent = `Leaderboard unavailable: ${(error as Error).message}` }
}
function stopLiveChat() {
  if (supabase && liveChatChannel) void supabase.removeChannel(liveChatChannel)
  liveChatChannel = null
  activeChatTarget = null
  chatHistoryLoading = false
  pendingChatRows = []
  seenChatMessageIds.clear()
}
function appendLiveChatMessage(message: ChatRow) {
  const rows = document.querySelector<HTMLElement>('#chat-messages')
  if (!rows || !message || message.id === undefined || typeof message.user_id !== 'string' || typeof message.username !== 'string' || typeof message.body !== 'string') return
  if (activeChatTarget) {
    const isConversationMessage = (message.user_id === currentUser?.id && message.recipient_id === activeChatTarget.id)
      || (message.user_id === activeChatTarget.id && message.recipient_id === currentUser?.id)
    if (!isConversationMessage) return
  } else if (message.recipient_id) return
  const id = String(message.id)
  if (!id || seenChatMessageIds.has(id)) return
  seenChatMessageIds.add(id)
  const entry = document.createElement('article')
  entry.className = `chat-message${message.user_id === currentUser?.id ? ' mine' : ''}`
  entry.dataset.chatMessageId = id
  const meta = document.createElement('div')
  meta.className = 'chat-message-meta'
  setText(meta, 'strong', 'chat-author', message.username)
  const timestamp = new Date(message.created_at)
  setText(meta, 'time', 'chat-time', Number.isNaN(timestamp.getTime()) ? '' : timestamp.toLocaleTimeString('en-NG', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }))
  const body = setText(entry, 'p', 'chat-message-body', message.body)
  body.dir = 'auto'
  entry.prepend(meta)
  rows.append(entry)
  while (rows.childElementCount > 80) {
    const oldest = rows.firstElementChild as HTMLElement | null
    if (!oldest) break
    if (oldest.dataset.chatMessageId) seenChatMessageIds.delete(oldest.dataset.chatMessageId)
    oldest.remove()
  }
  rows.scrollTop = rows.scrollHeight
}
async function loadLiveChatHistory(channel: any) {
  if (!supabase || liveChatChannel !== channel) return
  chatHistoryLoading = true
  pendingChatRows = []
  const state = document.querySelector<HTMLElement>('#chat-state')
  try {
    let query = supabase.from('abj_chat_messages').select('id,user_id,recipient_id,username,body,created_at')
    if (activeChatTarget && currentUser) {
      query = query.or(`and(user_id.eq.${currentUser.id},recipient_id.eq.${activeChatTarget.id}),and(user_id.eq.${activeChatTarget.id},recipient_id.eq.${currentUser.id})`)
    } else query = query.is('recipient_id', null)
    const { data, error } = await query.order('created_at', { ascending: false }).limit(60)
    if (liveChatChannel !== channel) return
    if (error) throw new Error(error.message)
    for (const row of (data || []).slice().reverse() as ChatRow[]) appendLiveChatMessage(row)
    const pending = pendingChatRows.slice().sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    chatHistoryLoading = false
    pendingChatRows = []
    for (const row of pending) appendLiveChatMessage(row)
    if (state) state.textContent = 'Connected · messages from the latest chat history are shown.'
  } catch (error) {
    if (liveChatChannel !== channel) return
    chatHistoryLoading = false
    if (state) state.textContent = `Chat history unavailable: ${(error as Error).message}`
  }
}
type HouseInviteRow = { id: string; sender_id: string; sender_username: string; recipient_id: string; recipient_username: string; status: string; created_at: string }
function appendHouseInvite(invite: HouseInviteRow) {
  const container = document.querySelector<HTMLElement>('#house-invites')
  if (!container || invite.recipient_id !== currentUser?.id || invite.status !== 'pending' || container.querySelector(`[data-invite-id="${invite.id}"]`)) return
  const row = document.createElement('div'); row.className = 'house-invite-row'; row.dataset.inviteId = invite.id
  setText(row, 'span', '', `${invite.sender_username} invited you over to their home.`)
  const accept = document.createElement('button'); accept.type = 'button'; accept.dataset.respondInvite = invite.id; accept.dataset.acceptInvite = 'true'; accept.textContent = 'ACCEPT'
  const decline = document.createElement('button'); decline.type = 'button'; decline.dataset.respondInvite = invite.id; decline.dataset.acceptInvite = 'false'; decline.textContent = 'DECLINE'
  row.append(accept, decline); container.append(row)
}
async function loadPendingHouseInvites() {
  if (!supabase || !currentUser) return
  const { data, error } = await supabase.from('abj_house_invites').select('id,sender_id,sender_username,recipient_id,recipient_username,status,created_at').eq('recipient_id', currentUser.id).eq('status', 'pending').order('created_at', { ascending: false }).limit(20)
  if (error) {
    const state = document.querySelector<HTMLElement>('#chat-state')
    if (state) state.textContent = 'Chat is available; house invites need the latest ABJ social database migration.'
    return
  }
  for (const invite of (data || []) as HouseInviteRow[]) appendHouseInvite(invite)
}
function showLiveChat(target: ChatTarget | null = null) {
  openPanel(target ? `Chat with ${target.username}` : 'Player chat', target ? 'PRIVATE MESSAGE' : 'ABJ COMMUNITY', target ? `Private conversation with ${target.username}. Only you and this player can read these messages.` : 'Live community chat. Search for a player to start a private conversation.')
  activeChatTarget = target
  if (target) {
    const back = document.createElement('button')
    back.type = 'button'; back.className = 'chat-back'; back.dataset.chatBack = 'true'; back.textContent = '← COMMUNITY CHAT'
    panelBody.append(back)
  }
  const searchForm = document.createElement('form')
  searchForm.id = 'player-search-form'; searchForm.className = 'chat-player-search'
  const searchInput = document.createElement('input')
  searchInput.name = 'query'; searchInput.type = 'search'; searchInput.minLength = 2; searchInput.maxLength = 16
  searchInput.autocomplete = 'off'; searchInput.placeholder = 'Search players by username…'; searchInput.setAttribute('aria-label', 'Search players by username')
  const searchButton = document.createElement('button')
  searchButton.type = 'submit'; searchButton.className = 'primary'; searchButton.textContent = 'SEARCH'
  searchForm.append(searchInput, searchButton); panelBody.append(searchForm)
  const searchResults = document.createElement('div')
  searchResults.id = 'player-search-results'; searchResults.className = 'player-search-results'
  panelBody.append(searchResults)
  if (target) {
    const tools = document.createElement('div'); tools.className = 'chat-player-tools'
    const transferForm = document.createElement('form'); transferForm.id = 'chat-transfer-form'; transferForm.className = 'chat-transfer-form'
    const amount = document.createElement('input'); amount.type = 'number'; amount.name = 'amount'; amount.min = '1'; amount.step = '1'; amount.required = true; amount.inputMode = 'numeric'; amount.placeholder = 'ABJ amount'; amount.setAttribute('aria-label', 'ABJ amount to send')
    const transferButton = document.createElement('button'); transferButton.type = 'submit'; transferButton.className = 'primary'; transferButton.textContent = `SEND ABJ TO ${target.username}`
    const transferState = document.createElement('span'); transferState.className = 'chat-tool-state'; transferState.id = 'chat-transfer-state'
    transferForm.append(amount, transferButton, transferState); tools.append(transferForm)
    const inviteButton = document.createElement('button'); inviteButton.type = 'button'; inviteButton.className = 'chat-invite-button'; inviteButton.dataset.houseInvite = target.username
    const atHome = currentCity === 'abuja' && Math.hypot(position.x - HOME_POSITION.x, position.z - HOME_POSITION.z) < 10
    inviteButton.disabled = !atHome
    inviteButton.textContent = atHome ? `INVITE ${target.username} TO YOUR HOME` : 'HOUSE INVITE · GO HOME FIRST'
    const inviteState = setText(tools, 'span', 'chat-tool-state', ''); inviteState.id = 'chat-invite-state'
    tools.append(inviteButton, inviteState); panelBody.append(tools)
  }
  const state = setText(panelBody, 'p', 'chat-state', 'Connecting to live chat…')
  state.id = 'chat-state'
  state.setAttribute('role', 'status')
  state.setAttribute('aria-live', 'polite')
  const rows = document.createElement('div')
  rows.id = 'chat-messages'
  rows.className = 'chat-messages'
  rows.setAttribute('role', 'log')
  rows.setAttribute('aria-live', 'polite')
  rows.setAttribute('aria-relevant', 'additions')
  panelBody.append(rows)
  if (!supabase || !currentUser || !playerProfile) {
    state.textContent = 'Sign in to read and send player messages.'
    return
  }

  const form = document.createElement('form')
  form.id = 'chat-form'
  form.className = 'chat-form'
  const label = document.createElement('label')
  label.htmlFor = 'chat-input'
  label.textContent = `${target ? `PRIVATE MESSAGE TO ${target.username}` : 'COMMUNITY MESSAGE'} · UP TO 300 CHARACTERS`
  const input = document.createElement('input')
  input.id = 'chat-input'
  input.name = 'message'
  input.type = 'text'
  input.maxLength = 600
  input.autocomplete = 'off'
  input.placeholder = target ? `Message ${target.username}…` : 'Say hello to the community…'
  input.required = true
  input.setAttribute('aria-label', 'Chat message')
  const actions = document.createElement('div')
  actions.className = 'chat-form-actions'
  const sendState = setText(actions, 'span', 'chat-send-state', '')
  sendState.id = 'chat-send-state'
  sendState.setAttribute('role', 'status')
  const send = document.createElement('button')
  send.type = 'submit'
  send.id = 'chat-send'
  send.className = 'primary'
  send.textContent = target ? 'SEND PRIVATE MESSAGE' : 'SEND TO COMMUNITY'
  actions.append(send)
  form.append(label, input, actions)
  panelBody.append(form)

  const invites = document.createElement('div')
  invites.id = 'house-invites'; invites.className = 'house-invites'
  panelBody.append(invites)
  const channel = supabase.channel(`abj-player-chat-${crypto.randomUUID()}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'abj_chat_messages' }, payload => {
      const message = payload.new as ChatRow
      if (chatHistoryLoading) pendingChatRows.push(message)
      else appendLiveChatMessage(message)
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'abj_house_invites', filter: `recipient_id=eq.${currentUser.id}` }, payload => {
      appendHouseInvite(payload.new as HouseInviteRow)
    })
  liveChatChannel = channel
  channel.subscribe((status: string) => {
    if (liveChatChannel !== channel) return
    if (status === 'SUBSCRIBED') {
      state.textContent = 'Live chat connected. Messages are shared with signed-in players.'
      void loadLiveChatHistory(channel)
      void loadPendingHouseInvites()
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      state.textContent = 'Could not connect to live chat. Check the chat migration and Realtime settings.'
    }
  })
}
type AdminUserRow = {
  user_id: string
  username: string
  abj_tokens: number
  created_at?: string
  account_status: 'active' | 'restricted' | 'admin'
  restricted_until: string | null
  restriction_reason: string | null
}
let adminUsersOffset = 0
async function loadAdminUsers() {
  const status = document.querySelector<HTMLElement>('#admin-users-status')!
  const rows = document.querySelector<HTMLElement>('#admin-users-list')!
  const query = document.querySelector<HTMLInputElement>('#admin-user-search')!.value.trim()
  status.textContent = 'Loading registered users…'
  rows.replaceChildren()
  try {
    const data = await runRpc('get_abj_admin_users', { p_search: query || null, p_limit: 50, p_offset: adminUsersOffset })
    if (!Array.isArray(data)) throw new Error('The database returned an invalid user list.')
    if (!data.length) {
      status.textContent = query ? 'No matching users on this page.' : 'No registered users yet.'
      document.querySelector<HTMLButtonElement>('#admin-users-prev')!.disabled = adminUsersOffset === 0
      document.querySelector<HTMLButtonElement>('#admin-users-next')!.disabled = true
      document.querySelector<HTMLElement>('#admin-users-page')!.textContent = `Page ${Math.floor(adminUsersOffset / 50) + 1}`
      return
    }
    status.textContent = `Showing ${data.length} player${data.length === 1 ? '' : 's'} on this page. Balances and status come from the database.`
    document.querySelector<HTMLButtonElement>('#admin-users-prev')!.disabled = adminUsersOffset === 0
    document.querySelector<HTMLButtonElement>('#admin-users-next')!.disabled = data.length < 50
    document.querySelector<HTMLElement>('#admin-users-page')!.textContent = `Page ${Math.floor(adminUsersOffset / 50) + 1}`
    for (const user of data as AdminUserRow[]) {
      const row = document.createElement('article')
      row.className = 'admin-user-row'
      row.dataset.username = user.username
      const top = document.createElement('div'); top.className = 'admin-user-top'
      setText(top, 'strong', 'admin-user-name', user.username)
      setText(top, 'span', 'admin-user-balance', `${Number(user.abj_tokens).toLocaleString()} ABJ`)
      row.append(top)
      const state = user.account_status === 'admin' ? 'ADMIN ACCOUNT · protected' : user.account_status === 'restricted'
        ? user.restricted_until ? `SUSPENDED until ${new Date(user.restricted_until).toLocaleString()} · ${user.restriction_reason || ''}` : `PERMANENT BAN · ${user.restriction_reason || ''}`
        : 'ACTIVE'
      setText(row, 'div', `admin-user-state${user.account_status === 'restricted' ? ' restricted' : ''}`, state)
      const actions = document.createElement('div'); actions.className = 'admin-user-actions'
      if (user.account_status === 'admin') { setText(actions, 'small', 'notice', 'Admin accounts cannot be restricted here.') } else {
      const reason = document.createElement('input')
      reason.name = 'reason'; reason.required = true; reason.minLength = 5; reason.maxLength = 240
      reason.placeholder = user.account_status === 'restricted' ? 'Reason to lift (5+ chars)' : 'Reason (5+ chars)'
      const duration = document.createElement('select'); duration.name = 'duration'
      for (const [value, label] of [['24', '24 hours'], ['168', '7 days'], ['720', '30 days'], ['permanent', 'Permanent ban']] as const) {
        const option = document.createElement('option'); option.value = value; option.textContent = label; duration.append(option)
      }
      actions.append(reason)
      if (user.account_status === 'restricted') {
        const lift = document.createElement('button'); lift.type = 'button'; lift.className = 'lift-ban'; lift.dataset.adminLift = user.username; lift.textContent = 'LIFT RESTRICTION'; actions.append(lift)
      } else {
        actions.append(duration)
        const restrict = document.createElement('button'); restrict.type = 'button'; restrict.dataset.adminRestrict = user.username; restrict.textContent = 'APPLY'; actions.append(restrict)
      }
      }
      row.append(actions); rows.append(row)
    }
  } catch (error) {
    const detail = (error as Error).message
    status.textContent = /get_abj_account_access_status|PGRST202|schema cache/i.test(detail)
      ? 'Admin Users setup is pending. Apply 20261209205200_abj_admin_user_controls.sql after the Auth/wallet and lifestyle migrations, then reload the page.'
      : `User list unavailable: ${detail}`
  }
}
function showSettings() {
  openPanel('Settings', 'PREFERENCES', 'Move with the analog joystick or WASD. Interact with E. Use the car to travel around the city; flights leave from airports.')
  const signout = document.createElement('button')
  signout.type = 'button'
  signout.id = 'phone-signout'
  signout.className = 'primary'
  signout.textContent = 'SIGN OUT'
  panelBody.append(signout)
}
function showPhone() {
  openPanel('ABJ Phone', 'HOME SCREEN', 'Your city and daily life in one place.', '<div class="phone-status"><span>● <b id="phone-time"></b> · ABJ</span><span>4G ▰</span></div><div class="phone-apps"><button class="app-profile" data-phone-app="profile"><i>◉</i><b>PROFILE</b></button><button class="app-stats" data-phone-app="stats"><i>◌</i><b>PLAYER STATS</b></button><button class="app-map" data-phone-app="map"><i>⌖</i><b>MAP</b></button><button class="app-wallet" data-phone-app="wallet"><i>₦</i><b>WALLET</b></button><button class="app-home" data-phone-app="home"><i>⌂</i><b>MY HOME</b></button><button class="app-jobs" data-phone-app="jobs"><i>▤</i><b>JOBS</b></button><button class="app-style" data-phone-app="wardrobe"><i>✦</i><b>STYLE HOUSE</b></button><button class="app-travel" data-phone-app="travel"><i>➤</i><b>TRAVEL</b></button><button class="app-events" data-phone-app="events"><i>✳</i><b>EVENTS</b></button><button class="app-leaderboard" data-phone-app="leaderboard"><i>★</i><b>TOP 50</b></button><button class="app-chat" data-phone-app="chat"><i>●</i><b>CHAT</b></button><button class="app-settings" data-phone-app="settings"><i>⚙</i><b>SETTINGS</b></button></div><div class="phone-dock"><button data-phone-app="map">MAP</button><button data-phone-app="wallet">WALLET</button><button data-phone-app="home">HOME</button></div>')
  panel.classList.add('phone-mode')
  document.querySelector('#panel-card')!.classList.add('phone-card')
  const time = document.querySelector<HTMLElement>('#phone-time')
  if (time) time.textContent = new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', hour: 'numeric', minute: '2-digit' }).format(new Date())
}
function showStats(tab: 'profile' | 'needs' | 'goals' | 'skills' = 'needs') {
  openPanel('Player stats', 'MY LIFE', 'Your character’s simulated needs for this play session.')
  const card = document.querySelector('#panel-card')!
  card.classList.add('stats-card')
  const head = document.createElement('div')
  head.className = 'stats-head'
  const avatarBadge = setText(head, 'span', 'stats-avatar', 'A')
  avatarBadge.setAttribute('aria-hidden', 'true')
  const identity = document.createElement('div')
  setText(identity, 'strong', 'stats-username', playerProfile?.username || 'Guest player')
  const mood = needs.hunger < 20 || needs.energy < 20 ? 'Tired · Hungry' : 'Feeling good · Ready to explore'
  setText(identity, 'small', 'stats-mood', mood)
  head.append(identity)
  panelBody.append(head)
  const tabs = document.createElement('nav')
  tabs.className = 'stats-tabs'
  for (const [key, label] of [['profile', 'Profile'], ['needs', 'Needs'], ['goals', 'Goals'], ['skills', 'Skills']] as const) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.statTab = key
    button.classList.toggle('selected', key === tab)
    button.textContent = label
    tabs.append(button)
  }
  panelBody.append(tabs)
  if (tab === 'needs') {
    const rows = document.createElement('div')
    rows.className = 'needs-list'
    const needsInfo = [
      ['hunger', 'Hunger', '◉', '#f0a240'], ['energy', 'Energy', 'ϟ', '#4387e7'], ['fun', 'Fun', '✳', '#e8b40b'],
      ['social', 'Social', '○', '#df4b9c'], ['hygiene', 'Hygiene', '◌', '#19a99e'], ['bladder', 'Bladder', '⌑', '#8955df'],
    ] as const
    for (const [key, title, glyph, color] of needsInfo) {
      const row = document.createElement('div')
      row.className = 'need-row'
      setText(row, 'span', 'need-icon', glyph).setAttribute('style', `--need-color:${color}`)
      const detail = document.createElement('div')
      detail.className = 'need-detail'
      const label = document.createElement('div')
      label.className = 'need-label'
      setText(label, 'span', '', title)
      setText(label, 'strong', '', String(Math.round(needs[key])))
      detail.append(label)
      const track = document.createElement('div')
      track.className = 'need-track'
      const fill = document.createElement('i')
      fill.style.width = `${Math.max(0, Math.min(100, needs[key]))}%`
      fill.style.background = color
      track.append(fill)
      detail.append(track)
      row.append(detail)
      rows.append(row)
    }
    panelBody.append(rows)
    setText(panelBody, 'p', 'stats-feeling', needs.energy < 20 ? 'Feeling: Low energy' : 'FEELINGS  ·  Ready for the day')
    if (currentCity === 'abuja' && Math.hypot(position.x - HOME_POSITION.x, position.z - HOME_POSITION.z) < 12) {
      const rest = document.createElement('button'); rest.type = 'button'; rest.id = 'rest-at-home'; rest.className = 'primary needs-rest'; rest.textContent = 'REST AT HOME · RESTORE ENERGY'; panelBody.append(rest)
    }
    setText(panelBody, 'small', 'notice', 'Needs change during this play session and are not saved to your account yet.')
  } else if (tab === 'profile') {
    const details = document.createElement('div')
    details.className = 'profile-details'
    for (const [label, value] of [['ACCOUNT', playerProfile?.username || 'Guest'], ['ORIGIN', playerProfile?.origin || 'Abuja'], ['ABJ TOKENS', `${tokens.toLocaleString()} ABJ`], ['HOME STYLE', HOME_COLOR_ITEMS.find(item => item.code === `home_color_${homeColor}`)?.title || 'Sandstone']]) {
      setText(details, 'span', 'profile-label', label)
      setText(details, 'strong', 'profile-value', value)
    }
    panelBody.append(details)
    const edit = document.createElement('div'); edit.className='local-profile-edit'; setText(edit,'h3','','TWO LOCAL PLAYER PROFILES')
    localPlayers.forEach((profile,i)=>{const form=document.createElement('div');form.className='job-row';form.innerHTML=`<label>PLAYER ${i+1} NAME<input data-local-profile-name="${i}" maxlength="16" value=""></label><label>STYLE<input data-local-profile-style="${i}" maxlength="20" value=""></label>`; panelBody.append(form); form.querySelector<HTMLInputElement>(`[data-local-profile-name="${i}"]`)!.value=profile.name; form.querySelector<HTMLInputElement>(`[data-local-profile-style="${i}"]`)!.value=profile.style })
    setText(edit,'small','notice','Both local players can customize a display name and style on this device. Account login and online identity remain separate.')
    panelBody.append(edit)
  } else if (tab === 'goals') {
    for (const [goal, state] of [['Visit a city park', 'Explore Jabi Lake Park'], ['Make your home yours', 'Choose a wall color or add furniture'], ['See the city by air', 'Book a game flight at the airport']]) {
      const row = document.createElement('div'); row.className = 'job-row'; setText(row, 'b', '', goal); setText(row, 'span', '', state); panelBody.append(row)
    }
  } else {
    for (const [skill, level] of [['City exploration', 'Rookie'], ['Home design', 'Rookie'], ['Travel', 'Rookie']]) {
      const row = document.createElement('div'); row.className = 'job-row'; setText(row, 'b', '', skill); setText(row, 'span', '', `Level 1 · ${level}`); panelBody.append(row)
    }
  }
}
function showPurchase(itemCode: string, title: string, description: string) {
  openPanel(title, 'CITY SERVICE', description)
  const row = document.createElement('div')
  row.className = 'job-row'
  setText(row, 'b', '', title)
  setText(row, 'span', '', description)
  const button = document.createElement('button')
  button.type = 'button'
  button.dataset.itemCode = itemCode
  button.textContent = 'PURCHASE'
  row.append(button)
  panelBody.append(row)
  setText(panelBody, 'p', 'form-message', '')
  panelBody.lastElementChild!.id = 'purchase-message'
}
function showHome() {
  const decorCount = HOME_DECOR_ITEMS.reduce((sum, item) => sum + (inventory[item.code] ?? 0), 0)
  openPanel('Your Maitama Home', 'HOME & PROPERTY', 'Walk up to the dining chair or bed and press E (or tap the interact button) to sit or lie down. Press E again to stand; resting in bed restores energy.')
  const actions = document.createElement('div')
  actions.className = 'phone-apps'
  actions.innerHTML = '<button data-home-action="visit"><b>GO TO MY HOME</b><small>Kitchen, bathroom and apartment</small></button><button data-home-action="decorate"><b>FURNITURE SHOP</b><small>Buy décor, then choose where it goes</small></button><button data-home-action="groceries"><b>WUSE GROCERY MARKET</b><small>Shop ingredients and cook at home</small></button><button data-home-action="cook"><b>PREPARE FOOD</b><small>Cook a meal using pantry groceries</small></button><button data-home-action="toilet"><b>USE THE TOILET</b><small>Restore bladder and improve hygiene at home</small></button><button data-home-action="colors"><b>PAINT & COLORS</b><small>Choose a wall finish for your home</small></button>'
  panelBody.append(actions)
  setText(panelBody, 'p', 'notice', `Furniture owned: ${decorCount}. House finishes and décor are saved to your account.`)
}
function showCatalogShop(title: string, kicker: string, copy: string, items: readonly LifestyleItem[], category: 'decoration' | 'clothing' | 'home_color' | 'grocery') {
  openPanel(title, kicker, copy)
  for (const item of items) {
    const row = document.createElement('div')
    row.className = 'job-row catalog-row'
    setText(row, 'b', '', item.title)
    const owned = category === 'home_color' && item.code === 'home_color_sand' ? 1 : (inventory[item.code] ?? 0)
    setText(row, 'span', '', `${item.description} · ${item.price === 0 ? 'INCLUDED' : `${item.price.toLocaleString()} ABJ`}${owned ? ` · owned ${owned}` : ''}`)
    const button = document.createElement('button')
    button.type = 'button'
    if (category === 'home_color' && owned > 0) {
      button.dataset.setHomeColor = item.code.slice('home_color_'.length)
      button.textContent = homeColor === button.dataset.setHomeColor ? 'APPLIED' : 'APPLY'
      button.disabled = homeColor === button.dataset.setHomeColor
    } else if (category === 'clothing' && owned > 0) {
      button.dataset.outfitCode = item.code
      button.textContent = equippedOutfit === item.code ? 'WEARING' : 'WEAR'
      button.disabled = equippedOutfit === item.code
    } else {
      button.dataset.itemCode = item.code
      button.dataset.storeCategory = category
      button.textContent = category === 'decoration' && owned > 0 ? `BUY AGAIN · ${item.price.toLocaleString()}` : `BUY · ${item.price.toLocaleString()}`
    }
    row.append(button)
    panelBody.append(row)
  }
  setText(panelBody, 'p', 'notice', 'Prices are in ABJ Tokens only. The database checks each price and ownership before it records a purchase.')
}
async function showWardrobe() {
  openPanel('Wuse Style House', 'CLOTHING SHOP', 'Choose a look. Clothing prices are listed in ABJ Tokens.')
  if (!playerProfile) { setText(panelBody, 'p', 'notice', 'Sign in to buy clothing and save your wardrobe.'); return }
  try {
    await refreshLifestyleInventory()
    showCatalogShop('Wuse Style House', 'CLOTHING SHOP', 'Choose a look. Clothing prices are listed in ABJ Tokens.', CLOTHING_ITEMS, 'clothing')
  } catch (error) { setText(panelBody, 'p', 'notice', `Wardrobe unavailable: ${(error as Error).message}`) }
}
function showHomeColorShop() {
  showCatalogShop('Paint & color', 'HOME STYLE SHOP', 'Choose a house finish. Sandstone is included; other colors cost ABJ Tokens.', HOME_COLOR_ITEMS, 'home_color')
}
function showGroceryShop() {
  showCatalogShop('Wuse Grocery Market','GROCERIES & PANTRY','Buy ingredients with ABJ Tokens. Purchases use the secure game store.',GROCERY_ITEMS,'grocery')
}
function showCooking() {
  openPanel('Home Kitchen','COOK A MEAL','Prepare a simple Abuja-style jollof rice meal using your pantry.');
  const row=document.createElement('div');row.className='job-row';setText(row,'b','','Jollof rice');setText(row,'span','',`Needs rice, tomatoes, peppers & onions · Pantry: ${['rice','tomato','pepper'].map(k=>`${k} ${inventory[`grocery_${k}`]||0}`).join(' · ')}`);const b=document.createElement('button');b.type='button';b.dataset.cookMeal='jollof';b.textContent='COOK MEAL';row.append(b);panelBody.append(row)
}
function useHomeBathroom() { openPanel('Home Bathroom','AT HOME','Use your apartment bathroom.'); if(currentCity!=='abuja'||Math.hypot(position.x-HOME_POSITION.x,position.z-HOME_POSITION.z)>14){setText(panelBody,'p','notice','Head home first to use the bathroom.');return} needs.bladder=100; needs.hygiene=Math.min(100,needs.hygiene+24); setText(panelBody,'p','notice','Bathroom break complete · bladder restored and hygiene improved.'); const b=document.createElement('button');b.type='button';b.dataset.statTab='needs';b.textContent='VIEW PLAYER NEEDS';panelBody.append(b) }
function showPlacementPicker(code:string) { openPanel('Place your new item','HOME FURNITURE','Choose where to put it in your apartment.'); const spots=[['Living room',0,2],['Kitchen',-4.5,-2.5],['Bedroom',4,-2],['Bathroom',5.3,3.4]] as const; for (const [label,x,z] of spots) { const b=document.createElement('button');b.type='button';b.className='place-choice';b.dataset.placeItem=code;b.dataset.placeX=String(x);b.dataset.placeZ=String(z);b.textContent=`PLACE IN ${label.toUpperCase()}`;panelBody.append(b) } }
function showDecorationShop() {
  if (!playerProfile) { openPanel('Furniture & Hardware', 'WUSE HOME STORE', 'Sign in to purchase home décor.'); setText(panelBody, 'p', 'notice', 'Sign in to buy decorations with saved ABJ Tokens.'); return }
  showCatalogShop('Furniture & Hardware', 'WUSE HOME STORE', 'Pick décor for your starter home. Items appear in your apartment after purchase.', HOME_DECOR_ITEMS, 'decoration')
}
function showEvents() {
  openPanel('Capital Events Pavilion', 'OCCASIONS', 'Visit weddings, live music and seasonal city gatherings. These are fictional in-game events.')
  for (const event of [
    ['Saturday wedding reception', 'Maitama · Formal dress welcome'],
    ['Capital live-music night', 'CBD · Evening event'],
    ['Abuja cultural festival', 'Wuse · Weekend celebration'],
  ]) {
    const row = document.createElement('div')
    row.className = 'job-row'
    setText(row, 'b', '', event[0]!)
    setText(row, 'span', '', event[1]!)
    panelBody.append(row)
  }
  setText(panelBody, 'p', 'notice', 'Visit Wuse Style House to shop for an event outfit.')
}
function showPark() {
  openPanel('Jabi Lake Park', 'PARK & RECREATION', 'Walk or drive over for a quiet break beside the trees. The park is represented in the game world.')
  setText(panelBody, 'p', 'notice', 'Use the map or the district markers to find the park. No real-world location tracking is used.')
}
function showTravel() {
  openPanel('City Travel', 'WALK · CAR · PLANE', 'Walk or drive between Abuja venues. For inter-city travel, go to an airport and choose a fare class.')
  for (const place of places.filter(item => item.kind !== 'airport')) {
    const row = document.createElement('div')
    row.className = 'job-row'
    setText(row, 'b', '', place.name)
    setText(row, 'span', '', `${place.kind.toUpperCase()} · ${place.x}, ${place.z}`)
    panelBody.append(row)
  }
}
function showAirport() {
  const returning = currentCity !== 'abuja'
  const destinations: Array<{ city: string; fareCode: string; name: string; district: string; description: string }> = returning
    ? [{ city: 'abuja', fareCode: currentCity, name: 'Abuja', district: 'Airport Road', description: 'Return to your Abuja home city' }]
    : FLIGHT_DESTINATIONS.map(item => ({ city: item.code, fareCode: item.code, name: item.name, district: item.district, description: item.description }))
  openPanel(returning ? `${currentCity.replace('_', ' ').toUpperCase()} Airport` : 'Abuja Airport Terminal', 'AIR TRAVEL · ABJ TOKENS', 'Choose a destination and cabin. Fares are game prices, not real airline tickets.')
  if (!playerProfile) { setText(panelBody, 'p', 'notice', 'Sign in to purchase a flight using ABJ Tokens.'); return }
  for (const destination of destinations) {
    for (const fareClass of ['Regular', 'VIP', 'VVIP'] as const satisfies readonly FlightClass[]) {
      const price = FLIGHT_PRICES[destination.fareCode]?.[fareClass]
      if (!price) continue
      const row = document.createElement('div')
      row.className = 'job-row flight-row'
      setText(row, 'b', '', `${destination.name} · ${fareClass}`)
      const cabinDescription = fareClass === 'Regular' ? 'Standard cabin' : fareClass === 'VIP' ? 'Executive cabin · priority boarding' : 'VVIP private-cabin experience'
      setText(row, 'span', '', `${destination.district} · ${cabinDescription} · ${price.toLocaleString()} ABJ`)
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.flightCity = destination.city
      button.dataset.flightFare = destination.fareCode
      button.dataset.flightClass = fareClass
      button.textContent = `FLY · ${price.toLocaleString()} ABJ`
      row.append(button)
      panelBody.append(row)
    }
  }
  setText(panelBody, 'p', 'notice', 'Flights are fictional gameplay routes. A ticket purchase is charged and logged by the database before take-off.')
}
function showLeaderboardMap(query = 'places in Abuja, Nigeria') {
  const q = encodeURIComponent(query)
  const googleMapKey = import.meta.env.VITE_MANUS_API_BROWSER_KEY || import.meta.env.VITE_GOOGLE_MAPS_EMBED_KEY || ''
  const mapsProxyBase = import.meta.env.VITE_MANUS_API_URL || ''
  const mapSrc = googleMapKey
    ? mapsProxyBase
      ? `${mapsProxyBase.replace(/\/$/, '')}/v1/maps/proxy/maps/embed/v1/search?key=${encodeURIComponent(googleMapKey)}&q=${q}&center=9.0765,7.3986&zoom=12&region=NG&language=en`
      : `https://www.google.com/maps/embed/v1/search?key=${encodeURIComponent(googleMapKey)}&q=${q}&center=9.0765,7.3986&zoom=12&region=NG&language=en`
    : ''
  const mapBody = googleMapKey
    ? `<form class="map-search" id="map-search"><input name="q" value="${query.replace(/[&<>"']/g, ' ').slice(0, 80)}" aria-label="Search places in Abuja" placeholder="Search any Abuja location"><button>SEARCH</button></form><iframe class="google-map" title="Google Maps search of Abuja" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" src="${mapSrc}"></iframe><small class="notice">Google Maps is a reference/search view. The playable city remains stylized and does not use device GPS.</small>`
    : `<p class="notice">The game map is a stylized Abuja prototype. Open a real-world place search in Google Maps:</p><a class="map-link" target="_blank" rel="noreferrer" href="https://www.google.com/maps/search/?api=1&query=${q}">OPEN GOOGLE MAPS SEARCH ↗</a><div class="district-list">WUSE <span>Wuse Market · jobs · style and hardware shops</span><br>MAITAMA <span>Starter home · cafés · hills</span><br>CBD <span>Capital Events Pavilion · business district</span><br>JABI <span>Jabi Lake Park</span><br>AIRPORT ROAD <span>Abuja Airport Terminal</span></div>`
  openPanel('Abuja, on Google Maps', 'LIVE CITY MAP', 'Tap a place to set an in-game waypoint. The game does not read your device location.', mapBody)
  const localMap = document.createElement('div')
  localMap.className = 'district-map'
  localMap.setAttribute('role', 'group')
  localMap.setAttribute('aria-label', 'Stylized Abuja district map')
  for (const [index, place] of places.entries()) {
    const pin = document.createElement('button')
    pin.type = 'button'
    pin.className = `district-map-pin pin-${place.kind}`
    pin.dataset.mapPlace = String(index)
    pin.title = place.name
    pin.setAttribute('aria-label', `Set route to ${place.name}`)
    pin.style.left = `${((place.x + 115) / 230) * 100}%`
    pin.style.top = `${((place.z + 115) / 230) * 100}%`
    localMap.append(pin)
  }
  panelBody.prepend(localMap)
  const placeList = document.createElement('div')
  placeList.className = 'map-place-list'
  for (const [index, place] of places.entries()) {
    const button = document.createElement('button')
    button.type = 'button'; button.dataset.mapPlace = String(index)
    setText(button, 'strong', '', place.name)
    setText(button, 'small', '', place.kind.toUpperCase())
    placeList.append(button)
  }
  panelBody.append(placeList)
  const routeNote = setText(panelBody, 'p', 'map-route-state', mapWaypoint ? `Waypoint: ${mapWaypoint.name}` : 'Choose a pin to plan your route.')
  routeNote.id = 'map-route-state'
  document.querySelector<HTMLFormElement>('#map-search')?.addEventListener('submit', event => {
    event.preventDefault()
    const form = event.currentTarget as HTMLFormElement
    showLeaderboardMap(`${String(new FormData(form).get('q') || 'places')} in Abuja, Nigeria`)
  })
}
function showPurchaseMessage(message: string) {
  const note = document.querySelector<HTMLElement>('#purchase-message')
  if (note) note.textContent = message
}
async function purchaseItem(code: string, button: HTMLButtonElement): Promise<void> {
  if (!playerProfile || !currentUser) throw new Error('Sign in to make an in-game purchase.')
  button.disabled = true
  const id = button.dataset.requestId || requestId()
  button.dataset.requestId = id
  try {
    await runRpc(code.startsWith('grocery_') ? 'purchase_abj_grocery' : code === 'home_ps3_gta_v' ? 'purchase_abj_ps3' : 'spend_abj_tokens', { p_item_code: code, p_request_id: id })
    await syncAfterTransaction()
    if (code.startsWith('home_') || code.startsWith('outfit_') || code.startsWith('grocery_')) await refreshLifestyleInventory()
    if (code.startsWith('home_color_')) {
      const colorCode = code.slice('home_color_'.length)
      await runRpc('set_abj_home_color', { p_color: colorCode })
      homeColor = colorCode
      home.setWallColor(HOME_COLOR_ITEMS.find(item => item.code === code)?.color || '#e6d9bf')
    }
    button.dataset.requestId = ''
  } catch (error) {
    button.disabled = false
    throw error
  }
}
function beginFlight(destinationCode: string) {
  const toAbuja = destinationCode === 'abuja'
  const destination = FLIGHT_DESTINATIONS.find(item => item.code === destinationCode)
  const target = toAbuja ? ABUJA_AIRPORT_POSITION.clone() : destination ? new THREE.Vector3(destination.x, 0, destination.z) : null
  if (!target) throw new Error('That destination is not available.')
  stopStreetPresence()
  resting = null
  flightState = { from: position.clone(), to: target, elapsed: 0, landingCity: toAbuja ? 'abuja' : destinationCode }
  driving = false
  car.visible = false
  avatar.visible = false
  airplane.group.position.set(position.x, 2, position.z)
  airplane.group.visible = true
  panel.setAttribute('hidden', '')
}
function visitHome() {
  resting = null
  driving = false
  car.visible = false
  avatar.visible = true
  currentCity = 'abuja'
  position.set(HOME_POSITION.x, 0, HOME_POSITION.z + 3)
  avatar.position.copy(position)
  yaw = 0
  startStreetPresence()
  panel.setAttribute('hidden', '')
}
function interact() {
  if (!active || flightState) return
  if (resting) {
    resting = null
    avatar.rotation.set(0, yaw, 0)
    avatar.position.copy(position)
    return
  }
  if (nearbyHomeInteraction && !driving) {
    resting = nearbyHomeInteraction.kind
    driving = false
    car.visible = false
    avatar.visible = true
    position.copy(nearbyHomeInteraction.use)
    yaw = nearbyHomeInteraction.yaw
    avatar.position.copy(position)
    panel.setAttribute('hidden', '')
    return
  }
  if (nearby) {
    if (nearby.kind === 'job') showJobs()
    else if (nearby.kind === 'clinic') showPurchase('rest_recover', 'Rest & recover', 'Health service · 50 ABJ')
    else if (nearby.kind === 'club') showPurchase('soft_drink', 'Soft drink', 'Nightlife · 25 ABJ')
    else if (nearby.kind === 'home') showHome()
    else if (nearby.kind === 'airport') showAirport()
    else if (nearby.kind === 'park') showPark()
    else if (nearby.kind === 'event') showEvents()
    else if (nearby.kind === 'hardware') showDecorationShop()
    else if (nearby.kind === 'clothing') void showWardrobe()
    return
  }
  if (!driving) {
    driving = true
    car.visible = true
    avatar.visible = false
    car.position.copy(position)
    car.rotation.y = yaw
    openPanel('City ride', 'VEHICLE', 'You are in a city car. Hold SHIFT and use WASD, or use the joystick, to drive. Press E near a service marker to interact.')
  } else {
    driving = false
    car.visible = false
    avatar.visible = true
    openPanel('On foot', 'VEHICLE', 'You left the car. Walk to a marked city service to interact.')
  }
}

// Authenticated wallet, profile and inventory are server-authoritative.
document.querySelectorAll<HTMLButtonElement>('[data-auth-mode]').forEach(button => button.addEventListener('click', () => switchAuthMode(button.dataset.authMode as 'signin' | 'signup')))
document.querySelectorAll<HTMLButtonElement>('[data-password-toggle]').forEach(button => button.addEventListener('click', () => {
  const input = document.getElementById(button.dataset.passwordToggle || '') as HTMLInputElement | null
  if (!input) return
  const show = input.type === 'password'; input.type = show ? 'text' : 'password'
  button.textContent = show ? 'HIDE PASSWORD' : 'SHOW PASSWORD'; button.setAttribute('aria-pressed', String(show))
}))
document.querySelector<HTMLButtonElement>('#forgot-password')!.addEventListener('click', async () => {
  const message = document.querySelector<HTMLElement>('#auth-message')!
  const email = document.querySelector<HTMLInputElement>('#auth-email')!
  if (!supabase) { message.textContent = 'Password reset is unavailable: Supabase is not configured.'; return }
  if (!email.value.trim() || !email.checkValidity()) { message.textContent = 'Enter your account email first.'; email.focus(); return }
  const button = document.querySelector<HTMLButtonElement>('#forgot-password')!; button.disabled = true
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: location.origin })
    if (error) throw error
    message.textContent = 'If an account exists for that email, a password reset link has been sent.'
  } catch (error) { message.textContent = authErrorMessage(error) }
  finally { button.disabled = false }
})
document.querySelector<HTMLFormElement>('#password-recovery-form')!.addEventListener('submit', async event => {
  event.preventDefault()
  const message = document.querySelector<HTMLElement>('#recovery-message')!
  const password = document.querySelector<HTMLInputElement>('#recovery-password')!.value
  const confirm = document.querySelector<HTMLInputElement>('#recovery-confirm')!.value
  if (password.length < 6 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) { message.textContent = 'Use at least 6 characters with letters and numbers.'; return }
  if (password !== confirm) { message.textContent = 'The passwords do not match.'; return }
  if (!supabase) { message.textContent = 'Password reset is unavailable: Supabase is not configured.'; return }
  const button = (event.currentTarget as HTMLFormElement).querySelector<HTMLButtonElement>('button[type=submit],button:not([type])')
  if (button) button.disabled = true
  try {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error
    await supabase.auth.signOut()
    recoveryInProgress = false
    document.querySelector<HTMLElement>('#password-recovery-screen')!.hidden = true
    document.querySelector<HTMLElement>('#welcome')!.hidden = false
    switchAuthMode('signin'); setAuthMessage('Password updated. Sign in with your new password.')
  } catch (error) { message.textContent = authErrorMessage(error) }
  finally { if (button) button.disabled = false }
})
supabase?.auth.onAuthStateChange(event => {
  if (event === 'PASSWORD_RECOVERY') {
    recoveryInProgress = true
    document.querySelector<HTMLElement>('#welcome')!.hidden = true
    document.querySelector<HTMLElement>('#password-recovery-screen')!.hidden = false
    document.querySelector<HTMLFormElement>('#password-recovery-form')!.reset()
  }
})
panelBody.addEventListener('submit', async event => {
  const form = event.target as HTMLFormElement
  if (form.id === 'player-search-form') {
    event.preventDefault()
    const query = String(new FormData(form).get('query') || '').trim()
    const results = document.querySelector<HTMLElement>('#player-search-results')
    if (!results) return
    results.replaceChildren()
    if (!supabase || !currentUser || !playerProfile) { setText(results, 'p', 'chat-tool-state', 'Sign in to search for players.'); return }
    if (query.length < 2 || query.length > 16) { setText(results, 'p', 'chat-tool-state', 'Enter at least two username characters.'); return }
    try {
      const { data, error } = await supabase.rpc('search_abj_players', { p_query: query })
      if (error) throw error
      if (!Array.isArray(data) || !data.length) { setText(results, 'p', 'chat-tool-state', 'No matching players found.'); return }
      for (const player of data as Array<{ user_id: string; username: string }>) {
        const row = document.createElement('div'); row.className = 'player-search-result'
        setText(row, 'strong', '', player.username)
        const open = document.createElement('button'); open.type = 'button'; open.dataset.chatUserId = player.user_id; open.dataset.chatUsername = player.username; open.textContent = 'MESSAGE'
        row.append(open); results.append(row)
      }
    } catch (error) { setText(results, 'p', 'chat-tool-state', `Player search unavailable: ${(error as Error).message}`) }
    return
  }
  if (form.id === 'chat-transfer-form') {
    event.preventDefault()
    const status = document.querySelector<HTMLElement>('#chat-transfer-state')
    const amount = Number(new FormData(form).get('amount'))
    if (!activeChatTarget || !status) return
    if (!Number.isSafeInteger(amount) || amount <= 0) { status.textContent = 'Enter a positive whole-token amount.'; return }
    const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')
    if (button) button.disabled = true
    status.textContent = 'Sending ABJ…'
    try {
      await runRpc('transfer_abj_tokens', { p_recipient_username: activeChatTarget.username, p_amount: amount, p_request_id: requestId() })
      await syncAfterTransaction()
      const recipient = activeChatTarget
      const receipt = `Sent ${amount.toLocaleString()} ABJ to ${recipient.username}.`
      const { error } = await supabase!.from('abj_chat_messages').insert({ user_id: currentUser!.id, username: playerProfile!.username, recipient_id: recipient.id, body: receipt })
      form.reset(); status.textContent = error ? `${receipt} The private chat receipt could not be posted.` : receipt
    } catch (error) { status.textContent = error instanceof BalanceRefreshError ? `Transfer recorded, but balance refresh failed: ${error.message}` : `Transfer failed: ${(error as Error).message}` }
    finally { if (button) button.disabled = false }
    return
  }
  if (form.id !== 'chat-form') return
  event.preventDefault()
  const input = form.querySelector<HTMLInputElement>('#chat-input')!
  const status = form.querySelector<HTMLElement>('#chat-send-state')!
  const button = form.querySelector<HTMLButtonElement>('#chat-send')!
  const validation = validateChatMessage(input.value)
  if (!validation.ok) { status.textContent = validation.reason; input.focus(); return }
  if (!supabase || !currentUser || !playerProfile) { status.textContent = 'Sign in to send a message.'; return }
  button.disabled = true
  status.textContent = 'Sending…'
  try {
    await runRpc('get_abj_account_access_status')
    const { error } = await supabase.from('abj_chat_messages').insert({
      user_id: currentUser.id,
      username: playerProfile.username,
      recipient_id: activeChatTarget?.id ?? null,
      body: validation.message,
    })
    if (error) throw new Error(error.message)
    input.value = ''
    status.textContent = 'Message sent.'
    input.focus()
  } catch (error) {
    const detail = (error as Error).message
    status.textContent = /abj_chat_messages|schema cache|does not exist/i.test(detail)
      ? 'Chat setup is pending. Apply the ABJ live-chat and social-features migrations.'
      : /rate limit/i.test(detail) ? detail : `Message not sent: ${detail}`
  } finally { button.disabled = false }
})

document.querySelector<HTMLFormElement>('#auth-form')!.addEventListener('submit', async event => {
  event.preventDefault()
  const message = document.querySelector<HTMLElement>('#auth-message')!
  const emailInput = document.querySelector<HTMLInputElement>('#auth-email')!
  const email = emailInput.value.trim()
  const password = document.querySelector<HTMLInputElement>('#auth-password')!.value
  if (!supabase) { message.textContent = 'Sign-in unavailable: configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'; setEconomyState('UNAVAILABLE · CONFIG MISSING'); return }
  if (!email || !emailInput.checkValidity()) { message.textContent = 'Enter a valid email address.'; return }
  if (!password) { message.textContent = 'Enter your password.'; return }
  const submit = document.querySelector<HTMLButtonElement>('#auth-submit')!
  submit.disabled = true
  try {
    if (authMode === 'signup') {
      const username = document.querySelector<HTMLInputElement>('#auth-username')!.value.trim()
      const originChoice = document.querySelector<HTMLSelectElement>('#auth-origin')!.value
      if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) { message.textContent = 'Username must be 3–16 letters, numbers or underscores.'; return }
      if (password.length < 6 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) { message.textContent = 'Use a password of at least 6 characters with letters and numbers.'; return }
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { username, origin: originChoice }, emailRedirectTo: location.origin } })
      if (error) throw error
      if (!data.session) { switchAuthMode('signin'); message.textContent = 'Account created. Verify your email using the link already sent, then sign in.'; return }
      if (!data.user) throw new Error('Signup returned a session without a user.')
      await enterWithUser(data.user)
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      if (!data.user || !data.session) throw new Error('Sign-in did not create an authenticated session.')
      await enterWithUser(data.user)
    }
  } catch (error) { message.textContent = authErrorMessage(error) }
  finally { submit.disabled = false }
})

// A true analog mobile stick sends a continuous vector, with a dead zone and pointer-capture release.
const joystickBase = document.querySelector<HTMLDivElement>('#joystick-base')!
const joystickKnob = document.querySelector<HTMLDivElement>('#joystick-knob')!
const speedControl = document.querySelector<HTMLInputElement>('#movement-speed')!
speedControl.addEventListener('input', () => {
  moveSpeedScale = Number(speedControl.value) / 100
  document.querySelector<HTMLElement>('#speed-value')!.textContent = `${speedControl.value}%`
})
const joystickRadius = 28
function updateJoystick(event: PointerEvent) {
  const rect = joystickBase.getBoundingClientRect()
  const dx = event.clientX - (rect.left + rect.width / 2)
  const dy = event.clientY - (rect.top + rect.height / 2)
  const length = Math.hypot(dx, dy)
  const scale = length > joystickRadius ? joystickRadius / length : 1
  let x = (dx * scale) / joystickRadius
  let y = -(dy * scale) / joystickRadius
  const magnitude = Math.hypot(x, y)
  if (magnitude < 0.14) { x = 0; y = 0 }
  else {
    const remapped = Math.min(1, (magnitude - 0.14) / 0.86)
    x = (x / magnitude) * remapped
    y = (y / magnitude) * remapped
  }
  touchMove.x = x
  touchMove.y = y
  joystickKnob.style.transform = `translate(calc(-50% + ${dx * scale}px), calc(-50% + ${dy * scale}px))`
}
function releaseJoystick() {
  joystickPointer = null
  touchMove.x = 0
  touchMove.y = 0
  joystickKnob.style.transform = 'translate(-50%, -50%)'
}
joystickBase.addEventListener('pointerdown', event => {
  event.preventDefault()
  joystickPointer = event.pointerId
  joystickBase.setPointerCapture(event.pointerId)
  updateJoystick(event)
})
joystickBase.addEventListener('pointermove', event => { if (event.pointerId === joystickPointer) updateJoystick(event) })
joystickBase.addEventListener('pointerup', event => { if (event.pointerId === joystickPointer) releaseJoystick() })
joystickBase.addEventListener('pointercancel', releaseJoystick)
joystickBase.addEventListener('lostpointercapture', releaseJoystick)

// The right half of the play screen is a drag-to-orbit camera pad; the left joystick remains independent.
const gameCanvas = renderer.domElement
gameCanvas.style.touchAction = 'none'
gameCanvas.addEventListener('pointerdown', event => {
  if (!active || event.clientX < window.innerWidth * 0.48 || event.target === joystickBase || joystickBase.contains(event.target as Node)) return
  cameraPointer = event.pointerId
  cameraLastPointer = { x: event.clientX, y: event.clientY }
  gameCanvas.setPointerCapture(event.pointerId)
  event.preventDefault()
})
gameCanvas.addEventListener('pointermove', event => {
  if (event.pointerId !== cameraPointer) return
  const dx = event.clientX - cameraLastPointer.x
  const dy = event.clientY - cameraLastPointer.y
  cameraLastPointer = { x: event.clientX, y: event.clientY }
  cameraYaw += dx * 0.008
  cameraPitch = THREE.MathUtils.clamp(cameraPitch - dy * 0.012, -2, 4)
  event.preventDefault()
})
const releaseCameraPointer = (event: PointerEvent) => { if (event.pointerId === cameraPointer) cameraPointer = null }
gameCanvas.addEventListener('pointerup', releaseCameraPointer)
gameCanvas.addEventListener('pointercancel', releaseCameraPointer)

addEventListener('keydown', event => {
  if ((event.target as HTMLElement | null)?.matches('input,textarea,select')) return
  keys.add(event.key.toLowerCase())
  if (event.key === ' ' || event.key.startsWith('Arrow')) event.preventDefault()
  if (event.key.toLowerCase() === 'e') interact()
})
addEventListener('keyup', event => keys.delete(event.key.toLowerCase()))
addEventListener('blur', () => { keys.clear(); releaseJoystick(); cameraPointer = null })
document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); releaseJoystick(); cameraPointer = null } })
interactButton.addEventListener('click', interact)
document.querySelector('#phone-button')!.addEventListener('click', showPhone)
document.querySelector('#map-button')!.addEventListener('click', () => showLeaderboardMap())
document.querySelector('#close-panel')!.addEventListener('click', () => { stopLiveChat(); panel.setAttribute('hidden', '') })
document.querySelector('#send-button')!.addEventListener('click', showWallet)
document.querySelector('#jobs-button')!.addEventListener('click', showJobs)
document.querySelector('#footer-phone')!.addEventListener('click', showPhone)
document.querySelector('#footer-map')!.addEventListener('click', () => showLeaderboardMap())
document.querySelector('#footer-home')!.addEventListener('click', showHome)

panelBody.addEventListener('click', async event => {
  const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-phone-app],[data-stat-tab],[data-map-place],[data-home-action],[data-job-code],[data-item-code],[data-outfit-code],[data-set-home-color],[data-flight-city],[data-place-item],[data-cook-meal],[data-chat-user-id],[data-chat-back],[data-house-invite],[data-respond-invite],#leaderboard-refresh,#phone-signout,#rest-at-home')
  if (!target) return
  if (target.dataset.chatUserId && target.dataset.chatUsername) { showLiveChat({ id: target.dataset.chatUserId, username: target.dataset.chatUsername }); return }
  if (target.dataset.chatBack !== undefined) { showLiveChat(); return }
  if (target.dataset.houseInvite) {
    const status = document.querySelector<HTMLElement>('#chat-invite-state')
    target.disabled = true
    try {
      const result = await runRpc('create_abj_house_invite', { p_recipient_username: target.dataset.houseInvite }) as { username?: string }
      if (status) status.textContent = `Home invitation sent to ${result?.username || target.dataset.houseInvite}.`
    } catch (error) { target.disabled = false; if (status) status.textContent = `Invite not sent: ${(error as Error).message}` }
    return
  }
  if (target.dataset.respondInvite) {
    const accepted = target.dataset.acceptInvite === 'true'
    target.disabled = true
    try {
      const result = await runRpc('respond_abj_house_invite', { p_invite_id: target.dataset.respondInvite, p_accept: accepted }) as { accepted?: boolean; host_username?: string }
      target.closest('.house-invite-row')?.remove()
      if (result?.accepted) {
        visitHome()
        stopLiveChat()
        showHome()
        setText(panelBody, 'p', 'notice', `You accepted ${result.host_username || 'the player'}’s invitation and arrived at the home area.`)
      }
    } catch (error) { target.disabled = false; const status = document.querySelector<HTMLElement>('#chat-state'); if (status) status.textContent = `Invite response failed: ${(error as Error).message}` }
    return
  }
  if (target.dataset.placeItem) { const code=target.dataset.placeItem; const i=(inventory[code]||1)-1; const spots=homePlacements[code]||[]; spots[i]={x:Number(target.dataset.placeX),z:Number(target.dataset.placeZ)}; homePlacements[code]=spots; try{localStorage.setItem('abj-home-placements',JSON.stringify(homePlacements))}catch{}; home.render(inventory,HOME_DECOR_ITEMS,homePlacements); showHome(); return }
  if (target.dataset.cookMeal) { const ingredients=['grocery_rice','grocery_tomato','grocery_pepper']; if(ingredients.some(k=>(inventory[k]||0)<1)){target.textContent='MISSING INGREDIENTS';return} try{ await runRpc('cook_abj_meal',{p_recipe:'jollof'}); for(const k of ingredients) inventory[k]-=1; needs.hunger=Math.min(100,needs.hunger+38); needs.fun=Math.min(100,needs.fun+8); showCooking() }catch(error){target.textContent=`ERROR · ${(error as Error).message}`} return }
  if (target.id === 'leaderboard-refresh') { void loadLeaderboard(); return }
  if (target.id === 'rest-at-home') { needs.energy = Math.min(100, needs.energy + 55); needs.fun = Math.min(100, needs.fun + 8); showStats('needs'); return }
  if (target.id === 'phone-signout') { await signOut(); return }
  if (target.dataset.mapPlace !== undefined) {
    const destination = places[Number(target.dataset.mapPlace)]
    if (!destination) return
    mapWaypoint = destination
    waypointLine.geometry.setFromPoints([new THREE.Vector3(position.x, 0.3, position.z), new THREE.Vector3(destination.x, 0.3, destination.z)])
    waypointLine.visible = true
    const status = document.querySelector<HTMLElement>('#waypoint-status')!
    status.hidden = false
    status.textContent = `ROUTE · ${destination.name.toUpperCase()}`
    const note = document.querySelector<HTMLElement>('#map-route-state')
    if (note) note.textContent = `Waypoint set: ${destination.name} · ${Math.round(Math.hypot(destination.x - position.x, destination.z - position.z))} m away.`
    return
  }
  const app = target.dataset.phoneApp
  if (target.dataset.statTab) { showStats(target.dataset.statTab as 'profile' | 'needs' | 'goals' | 'skills'); return }
  if (target.dataset.setHomeColor) {
    target.disabled = true
    try {
      await runRpc('set_abj_home_color', { p_color: target.dataset.setHomeColor })
      homeColor = target.dataset.setHomeColor
      home.setWallColor(HOME_COLOR_ITEMS.find(item => item.code === `home_color_${homeColor}`)?.color || '#e6d9bf')
      showHomeColorShop()
    } catch (error) { target.disabled = false; target.textContent = `ERROR · ${(error as Error).message}` }
    return
  }
  if (app) {
    if (app === 'profile') showStats('profile')
    else if (app === 'stats') showStats()
    else if (app === 'wallet') showWallet()
    else if (app === 'jobs') showJobs()
    else if (app === 'home') showHome()
    else if (app === 'wardrobe') void showWardrobe()
    else if (app === 'travel') showTravel()
    else if (app === 'events') showEvents()
    else if (app === 'map') showLeaderboardMap()
    else if (app === 'leaderboard') showLeaderboard()
    else if (app === 'chat') showLiveChat()
    else showSettings()
    return
  }
  const homeAction = target.dataset.homeAction
  if (homeAction) { if (homeAction === 'visit') visitHome(); else if (homeAction === 'colors') showHomeColorShop(); else if(homeAction==='groceries') showGroceryShop(); else if(homeAction==='cook') showCooking(); else if(homeAction==='toilet') useHomeBathroom(); else showDecorationShop(); return }
  if (target.dataset.outfitCode) {
    target.disabled = true
    try {
      const code = target.dataset.outfitCode
      await runRpc('set_abj_outfit', { p_item_code: code })
      equippedOutfit = code
      applyOutfit(code)
      void showWardrobe()
    } catch (error) { target.disabled = false; target.textContent = `ERROR · ${(error as Error).message}` }
    return
  }
  if (target.dataset.flightCity) {
    const flightCity = target.dataset.flightCity
    const fareCode = target.dataset.flightFare!
    const fareClass = target.dataset.flightClass as FlightClass
    target.disabled = true
    try {
      await purchaseItem(flightItemCode(fareCode, fareClass), target)
      beginFlight(flightCity)
    } catch (error) { target.disabled = false; target.textContent = `ERROR · ${(error as Error).message}` }
    return
  }
  if (!currentUser || !playerProfile) { target.textContent = 'SIGN IN REQUIRED'; return }
  target.disabled = true
  try {
    if (target.dataset.jobCode) {
      await runRpc('complete_abj_job', { p_job_code: target.dataset.jobCode, p_request_id: target.dataset.requestId || requestId() })
      await syncAfterTransaction()
      target.textContent = 'SHIFT COMPLETE'
      const note = document.createElement('small')
      note.className = 'notice'
      note.textContent = 'Job completion recorded by the database.'
      target.parentElement?.append(note)
    } else if (target.dataset.itemCode) {
      await purchaseItem(target.dataset.itemCode, target)
      target.textContent = 'PURCHASED'
      const code = target.dataset.itemCode
      if (code === 'rest_recover') needs.energy = Math.min(100, needs.energy + 35)
      if (code === 'soft_drink') { needs.hunger = Math.min(100, needs.hunger + 12); needs.fun = Math.min(100, needs.fun + 10) }
      if (code.startsWith('home_color_')) showHomeColorShop()
      else if (code.startsWith('home_')) { home.render(inventory, HOME_DECOR_ITEMS, homePlacements); showPlacementPicker(code) }
      else if (code.startsWith('grocery_')) showGroceryShop()
      else if (code.startsWith('outfit_')) void showWardrobe()
      showPurchaseMessage(`Purchase recorded. Current balance: ${tokens.toLocaleString()} ABJ.`)
    }
    void loadLeaderboard()
  } catch (error) {
    if (error instanceof BalanceRefreshError) {
      target.disabled = true
      target.textContent = 'RECORDED · REFRESH NEEDED'
      const note = document.createElement('small')
      note.className = 'notice'
      note.textContent = `Transaction completed, but the balance could not be refreshed: ${error.message}`
      target.parentElement?.append(note)
    } else {
      target.disabled = false
      target.textContent = `ERROR · ${(error as Error).message}`
      showPurchaseMessage((error as Error).message)
    }
  }
})
panelBody.addEventListener('input', event => { const el=event.target as HTMLInputElement; const name=el.dataset.localProfileName; const style=el.dataset.localProfileStyle; if(name!==undefined||style!==undefined){const i=Number(name??style); if(localPlayers[i]){if(name!==undefined)localPlayers[i]!.name=el.value.slice(0,16)||`Player ${i+1}`;if(style!==undefined)localPlayers[i]!.style=el.value.slice(0,20)||'Explorer';try{localStorage.setItem('abj-local-players',JSON.stringify(localPlayers))}catch{}}}})
panelBody.addEventListener('submit', async event => {
  const form = event.target as HTMLFormElement
  if (form.id !== 'transfer-form') return
  event.preventDefault()
  const data = new FormData(form)
  const recipient = String(data.get('recipient') || '').trim()
  const amount = Number(data.get('amount'))
  const message = document.querySelector<HTMLElement>('#transfer-message')!
  if (!/^[A-Za-z0-9_]{3,16}$/.test(recipient)) { message.textContent = 'Use a 3–16 character username with letters, numbers or underscore.'; return }
  if (recipient.toLowerCase() === playerProfile?.username.toLowerCase()) { message.textContent = 'Choose a different recipient.'; return }
  if (!Number.isSafeInteger(amount) || amount <= 0) { message.textContent = 'Enter a positive whole-token amount.'; return }
  message.textContent = 'Submitting transfer to the database…'
  const button = form.querySelector<HTMLButtonElement>('button')
  if (button) button.disabled = true
  try {
    await runRpc('transfer_abj_tokens', { p_recipient_username: recipient, p_amount: amount, p_request_id: requestId() })
    await syncAfterTransaction()
    form.reset()
    message.textContent = `Transfer to ${recipient} recorded. Balance refreshed from your profile.`
    void loadLeaderboard()
  } catch (error) { message.textContent = error instanceof BalanceRefreshError ? `Transfer recorded, but balance refresh failed: ${error.message}` : `Transfer failed: ${(error as Error).message}` }
  finally { if (button) button.disabled = false }
})

async function signOut(message = 'You have signed out.') {
  stopLiveChat()
  unsubscribeLeaderboard()
  unsubscribeWalletNotifications()
  stopStreetPresence()
  if (supabase) { try { await supabase.auth.signOut() } catch (error) { console.warn('Remote sign-out failed:', error) } }
  playerProfile = null
  currentUser = null
  active = false
  resting = null
  avatar.rotation.set(0, 0, 0)
  document.querySelector<HTMLElement>('#touch-controls')!.hidden = true
  tokens = 0
  inventory = {}
  equippedOutfit = 'starter'
  homeColor = 'sand'
  home.setWallColor(HOME_COLOR_ITEMS[0]!.color)
  applyOutfit(equippedOutfit)
  driving = false
  car.visible = false
  avatar.visible = true
  flightState = null
  home.render(inventory, HOME_DECOR_ITEMS, homePlacements)
  panel.setAttribute('hidden', '')
  showWelcome(supabase ? message : 'Supabase is not configured.')
  document.querySelector('#loader')!.classList.add('done')
}

document.querySelector<HTMLFormElement>('#admin-login')!.addEventListener('submit', async event => {
  event.preventDefault()
  const data = new FormData(event.currentTarget as HTMLFormElement)
  const message = document.querySelector<HTMLElement>('#admin-message')!
  const email = String(data.get('email') || '').trim()
  const password = String(data.get('password') || '')
  if (!supabase) { message.textContent = 'Admin sign-in unavailable: Supabase is not configured.'; return }
  message.textContent = 'Signing in and checking database authorization…'
  try {
    const { data: auth, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    if (!auth.user || !auth.session) throw new Error('Authentication did not return an active session.')
    currentUser = auth.user
    const { data: isAdmin, error: roleError } = await supabase.rpc('is_abj_admin')
    if (roleError) throw new Error(`Could not verify admin access: ${roleError.message}`)
    if (isAdmin !== true) {
      await supabase.auth.signOut()
      currentUser = null
      throw new Error('Access denied: this account is not an ABJ admin.')
    }
    await loadProfile(auth.user.id)
    document.querySelector<HTMLElement>('#admin-identity')!.textContent = `Signed in as ${playerProfile?.username || email} · database admin verified`
    document.querySelector<HTMLFormElement>('#admin-login')!.hidden = true
    document.querySelector<HTMLElement>('#admin-console')!.removeAttribute('hidden')
    message.textContent = ''
  } catch (error) { message.textContent = authErrorMessage(error); (event.currentTarget as HTMLFormElement).reset() }
})
document.querySelectorAll<HTMLButtonElement>('[data-admin-tab]').forEach(button => button.addEventListener('click', () => {
  const tab = button.dataset.adminTab
  document.querySelectorAll<HTMLButtonElement>('[data-admin-tab]').forEach(item => item.classList.toggle('selected', item === button))
  document.querySelector<HTMLElement>('#admin-wallet-tab')!.toggleAttribute('hidden', tab !== 'wallet')
  document.querySelector<HTMLElement>('#admin-users-tab')!.toggleAttribute('hidden', tab !== 'users')
  if (tab === 'users') void loadAdminUsers()
}))
document.querySelector('#admin-users-refresh')!.addEventListener('click', () => void loadAdminUsers())
document.querySelector('#admin-users-prev')!.addEventListener('click', () => { adminUsersOffset = Math.max(0, adminUsersOffset - 50); void loadAdminUsers() })
document.querySelector('#admin-users-next')!.addEventListener('click', () => { adminUsersOffset += 50; void loadAdminUsers() })
let adminSearchTimer = 0
document.querySelector<HTMLInputElement>('#admin-user-search')!.addEventListener('input', () => {
  window.clearTimeout(adminSearchTimer)
  adminUsersOffset = 0
  adminSearchTimer = window.setTimeout(() => void loadAdminUsers(), 250)
})
document.querySelector('#admin-users-list')!.addEventListener('click', async event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-admin-restrict],[data-admin-lift]')
  if (!button) return
  const row = button.closest<HTMLElement>('.admin-user-row')!
  const username = button.dataset.adminRestrict || button.dataset.adminLift || ''
  const reason = row.querySelector<HTMLInputElement>('input[name="reason"]')!.value.trim()
  if (reason.length < 5 || reason.length > 240) { row.querySelector<HTMLInputElement>('input[name="reason"]')!.focus(); return }
  const lifting = Boolean(button.dataset.adminLift)
  const permanent = row.querySelector<HTMLSelectElement>('select[name="duration"]')?.value === 'permanent'
  if (permanent && !window.confirm(`Permanently ban ${username} from ABJ Lifestyle? This can be reversed by an admin.`)) return
  button.disabled = true
  document.querySelector<HTMLElement>('#admin-users-status')!.textContent = lifting ? `Removing restriction from ${username}…` : `Applying restriction to ${username}…`
  try {
    if (lifting) {
      await runRpc('admin_lift_abj_user_restriction', { p_target_username: username, p_reason: reason })
    } else {
      const value = row.querySelector<HTMLSelectElement>('select[name="duration"]')!.value
      const hours = value === 'permanent' ? null : Number(value)
      await runRpc('admin_set_abj_user_restriction', { p_target_username: username, p_duration_hours: hours, p_reason: reason })
    }
    await loadAdminUsers()
  } catch (error) {
    button.disabled = false
    document.querySelector<HTMLElement>('#admin-users-status')!.textContent = `Account action failed: ${(error as Error).message}`
  }
})
document.querySelector<HTMLFormElement>('#admin-action')!.addEventListener('submit', async event => {
  event.preventDefault()
  const form = event.currentTarget as HTMLFormElement
  const message = document.querySelector<HTMLElement>('#action-message')!
  const data = new FormData(form)
  const username = String(data.get('username') || '').trim()
  const amount = Number(data.get('amount'))
  const action = String(data.get('action'))
  if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) { message.textContent = 'Enter a valid 3–16 character username.'; return }
  if (!Number.isSafeInteger(amount) || amount <= 0) { message.textContent = 'Enter a positive whole-token amount.'; return }
  message.textContent = 'Submitting database transaction…'
  try {
    if (action === 'grant') await runRpc('admin_grant_abj', { p_target_username: username, p_amount: amount, p_request_id: requestId() })
    else await runRpc('transfer_abj_tokens', { p_recipient_username: username, p_amount: amount, p_request_id: requestId() })
    await syncAfterTransaction()
    message.textContent = `${action === 'grant' ? 'Admin grant' : 'Admin transfer'} to ${username} recorded. Your profile balance was refreshed.`
    form.reset()
  } catch (error) { message.textContent = error instanceof BalanceRefreshError ? `Transaction recorded, but balance refresh failed: ${error.message}` : `Transaction failed: ${(error as Error).message}` }
})
document.querySelector('#admin-logout')!.addEventListener('click', async () => { try { if (supabase) await supabase.auth.signOut() } finally { location.reload() } })

const adminScreen = document.querySelector<HTMLElement>('#admin-screen')!
if (location.pathname === '/elite') {
  adminScreen.hidden = false
  document.querySelector('#welcome')!.setAttribute('hidden', '')
  document.querySelector('.topbar')!.setAttribute('hidden', '')
  document.querySelector('.footer')!.setAttribute('hidden', '')
  document.querySelector('.district-card')!.setAttribute('hidden', '')
  document.querySelector('.controls-hint')!.setAttribute('hidden', '')
}
if (supabase && location.pathname !== '/elite') {
  window.setInterval(() => {
    if (!active || !currentUser || !supabase) return
    void Promise.resolve(supabase.rpc('get_abj_account_access_status')).then(async ({ data, error }) => {
      if (error) { console.warn('Account access recheck failed:', error.message); return }
      if (data?.allowed === false) await signOut(data.message || 'This ABJ Lifestyle account is currently suspended.')
    }).catch(error => console.warn('Account access recheck failed:', error))
  }, 15000)
  void supabase.auth.getSession().then(({ data, error }) => {
    if (error) { setEconomyState('UNAVAILABLE · SESSION ERROR'); setAuthMessage(error.message); return }
    if (data.session && !recoveryInProgress) void enterWithUser(data.session.user)
  }).catch(error => { setEconomyState('UNAVAILABLE · SESSION ERROR'); setAuthMessage((error as Error).message) })
} else if (!supabase) setEconomyState('UNAVAILABLE · CONFIG MISSING')

const clock = new THREE.Clock()
function moveWithCollision(dx: number, dz: number, radius: number) {
  const moved = slideMove(position.x, position.z, dx, dz, radius, collisionBounds)
  position.set(moved.x, position.y, moved.z)
}
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  renderer.setPixelRatio(Math.min(devicePixelRatio, isTouchDevice ? 1.25 : 1.75))
}
addEventListener('resize', resize)
function updateDistrictAndMarker() {
  nearby = null
  nearbyHomeInteraction = null
  for (const place of places) {
    if (Math.hypot(position.x - place.x, position.z - place.z) < 5) { nearby = place; break }
  }
  if (!driving && !resting && Math.hypot(position.x - HOME_POSITION.x, position.z - HOME_POSITION.z) < 13) {
    nearbyHomeInteraction = home.interactions.find(item => Math.hypot(position.x - item.approach.x, position.z - item.approach.z) < 2.2) || null
  }
  if (currentCity === 'abuja') {
    const district = districts.find(item => Math.hypot(position.x - item.x, position.z - item.z) < item.r) || districts[0]!
    districtEl.textContent = district.name
    locationEl.textContent = nearbyHomeInteraction ? nearbyHomeInteraction.kind.toUpperCase() : nearby?.kind === 'home' ? 'Abuja, Nigeria' : nearby?.name || 'Abuja, Nigeria'
  } else {
    const destination = FLIGHT_DESTINATIONS.find(item => item.code === currentCity)
    districtEl.textContent = destination?.name.toUpperCase() || currentCity.toUpperCase()
    locationEl.textContent = nearby?.name || destination?.district || 'City Airport'
  }
  interactButton.hidden = !active
  interactButton.textContent = resting ? 'E · STAND UP' : nearbyHomeInteraction ? `E · ${nearbyHomeInteraction.kind === 'chair' ? 'SIT ON CHAIR' : 'LIE ON BED'}` : nearby ? `E · ${nearby.name.toUpperCase()}` : driving ? 'E · EXIT CAR' : 'E · ENTER CAR'
}
function frame() {
  requestAnimationFrame(frame)
  const dt = Math.min(clock.getDelta(), 0.05)
  if (active) {
    const keyboardInput = keyboardMovementInput(keys)
    const forwardInput = resting ? 0 : joystickPointer !== null ? touchMove.y : keyboardInput.forward
    const sideInput = resting ? 0 : joystickPointer !== null ? touchMove.x : keyboardInput.side
    const moveAmount = Math.min(1, Math.hypot(forwardInput, sideInput))
    if (flightState) {
      flightState.elapsed += dt
      const t = Math.min(1, flightState.elapsed / 3.2)
      const point = new THREE.Vector3().lerpVectors(flightState.from, flightState.to, t)
      point.y = 2 + Math.sin(t * Math.PI) * 34
      airplane.group.position.copy(point)
      airplane.group.rotation.y = Math.atan2(flightState.to.x - flightState.from.x, flightState.to.z - flightState.from.z)
      airplane.propeller.rotation.z += dt * 48
      if (t >= 1) {
        position.copy(flightState.to)
        currentCity = flightState.landingCity
        flightState = null
        avatar.position.copy(position)
        avatar.visible = true
        airplane.group.position.set(position.x, 1.8, position.z)
        startStreetPresence()
        const destinationName = currentCity === 'abuja' ? 'Abuja' : FLIGHT_DESTINATIONS.find(item => item.code === currentCity)?.name || currentCity
        openPanel(`Landed in ${destinationName}`, 'FLIGHT ARRIVAL', 'Your flight is complete. Walk around the destination or use the airport for a return trip.')
      }
    } else {
      needs.hunger = Math.max(0, needs.hunger - dt * 0.0035)
      needs.fun = Math.max(0, needs.fun - dt * 0.0018)
      needs.social = Math.max(0, needs.social - dt * 0.0012)
      needs.hygiene = Math.max(0, needs.hygiene - dt * (moveAmount > 0.1 ? 0.003 : 0.001))
      needs.bladder = Math.max(0, needs.bladder - dt * 0.0016)
      needs.energy = Math.max(0, Math.min(100, needs.energy - dt * (moveAmount > 0.1 ? 0.005 : 0.001)))
      if (resting === 'bed') needs.energy = Math.min(100, needs.energy + dt * 1.25)
      const speed = (driving ? 9 : 3.6) * moveSpeedScale
      const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
      if (driving) {
        if (moveAmount > 0.025) yaw -= sideInput * dt * 1.35
        moveWithCollision(forward.x * forwardInput * speed * dt, forward.z * forwardInput * speed * dt, 1.05)
      } else if (moveAmount > 0.025) {
        const worldDirection = localInputToWorld(sideInput, forwardInput, cameraYaw)
        const direction = new THREE.Vector3(worldDirection.x, 0, worldDirection.z).normalize()
        moveWithCollision(direction.x * speed * moveAmount * dt, direction.z * speed * moveAmount * dt, 0.38)
        const targetYaw = Math.atan2(direction.x, direction.z)
        const turn = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw))
        yaw += turn * (1 - Math.exp(-10 * dt))
      }
      position.x = THREE.MathUtils.clamp(position.x, -115, 115)
      position.z = THREE.MathUtils.clamp(position.z, -115, 115)
      if (driving) {
        car.position.copy(position)
        car.rotation.y = yaw
      } else if (resting === 'chair') {
        avatar.position.copy(position)
        avatar.position.y = -0.3
        avatar.rotation.set(0, yaw, 0)
        legs[0]!.rotation.x = -0.9; legs[1]!.rotation.x = -0.9
        arms[0]!.rotation.x = -0.2; arms[1]!.rotation.x = -0.2
      } else if (resting === 'bed') {
        avatar.position.copy(position)
        avatar.position.y = 1.02
        avatar.rotation.set(-Math.PI / 2, yaw, 0)
        legs[0]!.rotation.x = 0; legs[1]!.rotation.x = 0
        arms[0]!.rotation.x = 0; arms[1]!.rotation.x = 0
      } else {
        avatar.position.copy(position)
        avatar.rotation.set(0, yaw, 0)
        const stride = moveAmount > 0.04 ? Math.sin(clock.elapsedTime * (5 + moveAmount * 7)) * 0.45 * moveAmount : Math.sin(clock.elapsedTime * 2) * 0.025
        legs[0]!.rotation.x = stride
        legs[1]!.rotation.x = -stride
        arms[0]!.rotation.x = -stride * 0.72
        arms[1]!.rotation.x = stride * 0.72
        avatar.position.y = Math.abs(stride) * 0.1
      }
      if (mapWaypoint) waypointLine.geometry.setFromPoints([new THREE.Vector3(position.x, 0.3, position.z), new THREE.Vector3(mapWaypoint.x, 0.3, mapWaypoint.z)])
      updateDistrictAndMarker()
    }
    const now = performance.now()
    updateRemoteStreetPlayers(dt, now)
    if (now - lastStreetBroadcastAt >= 150) {
      lastStreetBroadcastAt = now
      sendStreetPose()
    }
    const focus = flightState ? airplane.group.position : resting === 'bed' ? position.clone().setY(1) : resting === 'chair' ? position.clone().setY(0.4) : position
    const insideHome = !flightState && currentCity === 'abuja' && Math.hypot(position.x - HOME_POSITION.x, position.z - HOME_POSITION.z) < 9
    const cameraHeight = THREE.MathUtils.clamp((insideHome ? 9.5 : 6) + cameraPitch, 3, 13)
    const desired = focus.clone().add(new THREE.Vector3(Math.sin(cameraYaw) * -8, cameraHeight, Math.cos(cameraYaw) * -8))
    camera.position.lerp(desired, 1 - Math.exp(-7 * dt))
    camera.lookAt(focus.x, focus.y + 1.3, focus.z)
  } else {
    const t = clock.elapsedTime * 0.035
    camera.position.set(Math.sin(t) * 80, 45, Math.cos(t) * 80)
    camera.lookAt(0, 4, 0)
  }
  renderer.render(scene, camera)
}
frame()
if (import.meta.env.DEV) {
  void Promise.all([import('../scripts/manus-tuning/adapter.js'), import('./game/tuning')]).then(async ([adapter, { tuning }]) => { await adapter.registerGameTuning(tuning) }).catch(() => {})
}
setTimeout(() => document.querySelector('#loader')?.classList.add('done'), 500)
;(window as any).__game = { scene, renderer, avatar, car, airplane: airplane.group, get state() { return { active, driving, origin, currentCity, position: position.toArray(), tokens, inventory, equippedOutfit, inFlight: Boolean(flightState) } } }
