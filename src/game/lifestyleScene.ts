import * as THREE from 'three'
import type { LifestyleItem } from './lifestyleCatalog'

export type MaterialFactory = (color: string, roughness?: number) => THREE.MeshStandardMaterial
export type ItemCounts = Record<string, number>

export const HOME_POSITION = new THREE.Vector3(43, 0, -38)
export const ABUJA_AIRPORT_POSITION = new THREE.Vector3(-72, 0, 68)

/** A roof-open starter apartment so its interior and decorations remain visible from the city camera. */
export function buildStarterHome(scene: THREE.Scene, mat: MaterialFactory) {
  const shell = new THREE.Group()
  shell.position.copy(HOME_POSITION)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(15, 0.36, 12), mat('#e0d5bd'))
  floor.position.set(0, 0.18, 0)
  floor.receiveShadow = true
  shell.add(floor)

  const wall = mat('#e6d9bf')
  const trim = mat('#9f7448')
  const solids: THREE.Mesh[] = []
  const addBox = (x: number, y: number, z: number, w: number, h: number, d: number, material: THREE.Material, solid = false) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
    mesh.position.set(x, y + h / 2, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    shell.add(mesh)
    if (solid) solids.push(mesh)
    return mesh
  }
  addBox(0, 0.36, -5.82, 15, 3.35, 0.35, wall, true)
  addBox(-7.32, 0.36, 0, 0.35, 3.35, 11.3, wall, true)
  addBox(7.32, 0.36, 0, 0.35, 3.35, 11.3, wall, true)
  addBox(-5.55, 0.36, 5.64, 3.5, 3.35, 0.35, wall, true)
  addBox(5.55, 0.36, 5.64, 3.5, 3.35, 0.35, wall, true)
  addBox(0, 3.63, -5.82, 15, 0.2, 0.48, trim)
  addBox(-7.32, 3.63, 0, 0.48, 0.2, 11.8, trim)
  addBox(7.32, 3.63, 0, 0.48, 0.2, 11.8, trim)
  addBox(0, 0.39, 0.25, 8.5, 0.08, 5.3, mat('#9b6748'))
  addBox(-5.1, 0.4, -3.2, 3.4, 0.05, 2.2, mat('#d7bd8d'))

  // A compact open-plan layout with a kitchen, dining nook and low divider.
  addBox(-4.8, 0.42, -4.6, 3.4, 1.1, 0.7, mat('#987553'))
  addBox(-4.8, 1.52, -4.6, 3.55, 0.1, 0.82, mat('#e6dfcf'))
  addBox(-5.35, 1.62, -4.55, 0.65, 0.82, 0.52, mat('#7f9a9a'))
  addBox(-3.7, 1.62, -4.55, 0.65, 0.82, 0.52, mat('#7f9a9a'))
  addBox(-5.0, 0.44, -1.3, 1.6, 0.12, 1.1, mat('#ad8050'))
  for (const x of [-5.6, -4.4]) for (const z of [-1.7, -0.9]) addBox(x, 0.42, z, 0.14, 0.75, 0.14, trim)
  addBox(-0.1, 0.42, -0.55, 0.18, 1.9, 3.25, mat('#d7c6a7'), true)
  addBox(-0.08, 2.38, -0.55, 0.35, 0.08, 3.25, trim)
  // Compact stove, sink and refrigerator make the kitchen visibly usable.
  addBox(-5.9, 0.48, -3.6, 0.7, 0.12, 0.68, mat('#343b3a'))
  for (const x of [-6.12, -5.68]) addBox(x, 0.61, -3.6, 0.13, 0.04, 0.13, mat('#b7a891'))
  addBox(-6.5, 0.42, -4.75, 0.85, 1.85, 0.8, mat('#d8ddd8'))
  addBox(-6.05, 1.1, -4.75, 0.04, 0.62, 0.03, trim)

  // A basic bed and side table make the starter property feel lived in before shopping.
  addBox(4.8, 0.42, -3.55, 3.2, 0.52, 4.1, mat('#6b8190'))
  addBox(4.8, 0.94, -4.25, 3.1, 0.18, 2.6, mat('#f2e8d6'))
  addBox(6.35, 0.42, -3.5, 0.9, 0.78, 0.9, trim)
  addBox(5.0, 0.45, -5.48, 3.0, 0.08, 0.18, mat('#8b6947'))
  addBox(5.0, 0.53, -5.48, 2.55, 1.2, 0.08, mat('#6b8990'))

  // A dining chair is placed beside the table and can be used as a sit interaction.
  addBox(-3.45, 0.42, -1.3, 0.78, 0.18, 0.76, mat('#8b5e40'))
  addBox(-3.88, 0.58, -1.3, 0.15, 0.82, 0.76, mat('#744a35'))
  for (const x of [-3.78, -3.12]) for (const z of [-1.58, -1.02]) addBox(x, 0, z, 0.12, 0.43, 0.12, trim)

  // Private bathroom nook: low divider, toilet bowl and cistern.
  addBox(3.0, 0.42, 2.55, 0.18, 2.15, 4.9, mat('#d8c8ad'), true)
  addBox(5.15, 0.42, 4.35, 4.1, 2.15, 0.18, mat('#d8c8ad'), true)
  addBox(5.65, 0.45, 3.35, 0.95, 0.35, 1.05, mat('#f3f1e9'))
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.38, 16), mat('#f8f6ee'))
  bowl.position.set(5.65, 0.72, 3.35); shell.add(bowl)
  addBox(5.65, 0.8, 2.9, 0.68, 0.8, 0.22, mat('#f5f3ea'))

  const sign = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.6, 0.16), mat('#243c35'))
  sign.position.set(0, 3.15, 6)
  shell.add(sign)
  scene.add(shell)

  const furniture = new THREE.Group()
  furniture.position.copy(HOME_POSITION)
  scene.add(furniture)

  function render(counts: ItemCounts, catalog: readonly LifestyleItem[], placements: Record<string, Array<{x:number; z:number}>> = {}): void {
    furniture.clear()
    const decor = catalog.filter(item => item.category === 'decoration')
    const slots = [new THREE.Vector3(-5.1,0.4,-1.2),new THREE.Vector3(-5.4,0.4,3.6),new THREE.Vector3(-2.4,0.4,-4.2),new THREE.Vector3(-2.6,0.4,2.4),new THREE.Vector3(1.5,0.4,-3.8)]
    let slotIndex = 0
    for (const item of decor) {
      const count = Math.max(0, Math.min(6, counts[item.code] ?? 0))
      for (let i = 0; i < count && slotIndex < slots.length; i += 1) {
        const object = makeFurniture(item, mat)
        const saved = placements[item.code]?.[i]
        object.position.set(saved?.x ?? slots[slotIndex % slots.length]!.x, 0.4, saved?.z ?? slots[slotIndex % slots.length]!.z)
        slotIndex += 1
        furniture.add(object)
      }
    }
  }
  function setWallColor(color: string): void {
    ;(wall as THREE.MeshStandardMaterial).color.set(color)
  }
  const interactions = [
    { kind: 'chair' as const, approach: new THREE.Vector3(HOME_POSITION.x - 2.5, 0, HOME_POSITION.z - 1.3), use: new THREE.Vector3(HOME_POSITION.x - 3.45, 0, HOME_POSITION.z - 1.3), yaw: -Math.PI / 2 },
    { kind: 'bed' as const, approach: new THREE.Vector3(HOME_POSITION.x + 2.15, 0, HOME_POSITION.z - 3.55), use: new THREE.Vector3(HOME_POSITION.x + 4.8, 0, HOME_POSITION.z - 3.25), yaw: 0 },
  ]
  return { shell, furniture, render, setWallColor, solids, interactions }
}

/** Stylized low-poly aircraft with a real fuselage, wings, tail and spinning propeller. */
export function createAirplane(mat: MaterialFactory): { group: THREE.Group; propeller: THREE.Group } {
  const group = new THREE.Group()
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 7.8, 10), mat('#e5e8df', 0.42))
  fuselage.rotation.x = Math.PI / 2
  fuselage.castShadow = true
  group.add(fuselage)

  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.22, 2.0), mat('#d8ddd3', 0.48))
  wing.position.y = 0.05
  wing.castShadow = true
  group.add(wing)
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.1), mat('#d8ddd3', 0.48))
  tailWing.position.set(0, 0.48, -3.05)
  group.add(tailWing)
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 1.25), mat('#c77945'))
  fin.position.set(0, 1.05, -3.0)
  group.add(fin)
  const windowMat = mat('#3e6f7e', 0.28)
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 8), windowMat)
  cockpit.scale.set(0.82, 0.58, 1.22)
  cockpit.position.set(0, 0.46, 2.05)
  group.add(cockpit)

  const propeller = new THREE.Group()
  propeller.position.z = 4.05
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), mat('#bb7044'))
  propeller.add(hub)
  const bladeMat = mat('#303737', 0.42)
  for (const angle of [0, Math.PI / 2]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.25, 0.12), bladeMat)
    blade.rotation.z = angle
    propeller.add(blade)
  }
  group.add(propeller)
  return { group, propeller }
}

function makeFurniture(item: LifestyleItem, mat: MaterialFactory): THREE.Group {
  const group = new THREE.Group()
  const add = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color))
    mesh.position.set(x, y + h / 2, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }

  if (item.code === 'home_lamp') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 1.8, 8), mat('#9a784d'))
    stem.position.y = 0.9
    group.add(stem)
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.56, 10, 1, true), mat(item.color))
    shade.position.y = 1.95
    group.add(shade)
  } else if (item.code === 'home_plant') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.5, 10), mat('#a4583f'))
    pot.position.y = 0.25
    group.add(pot)
    for (let i = 0; i < 5; i += 1) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 0), mat(item.color))
      leaf.position.set(Math.cos(i * 1.25) * 0.22, 0.85 + (i % 2) * 0.24, Math.sin(i * 1.25) * 0.22)
      leaf.scale.set(0.65, 1.5, 0.65)
      group.add(leaf)
    }
  } else if (item.code === 'home_art') {
    add(0, 0.2, 0, 1.5, 1.1, 0.12, '#805938')
    add(0, 0.28, 0.08, 1.25, 0.86, 0.04, item.color)
    add(-0.27, 0.44, 0.12, 0.1, 0.34, 0.03, '#e6c16f')
    add(0.16, 0.36, 0.12, 0.56, 0.16, 0.03, '#314f59')
  } else if (item.code === 'home_sofa') {
    add(0, 0.1, 0, 2.8, 0.65, 1.25, item.color)
    add(0, 0.7, -0.48, 2.8, 0.95, 0.3, item.color)
    add(-1.28, 0.45, 0, 0.25, 0.72, 1.2, '#745f4d')
    add(1.28, 0.45, 0, 0.25, 0.72, 1.2, '#745f4d')
  } else if (item.code === 'home_ps3_gta_v') {
    add(0, 0.35, 0, 2.1, 1.25, 0.18, '#202729')
    add(0, 0.47, 0.11, 1.78, 0.91, 0.04, '#467780')
    add(0, 0.05, -0.1, 0.18, 0.34, 0.18, '#67645c')
    add(0, 0.08, 0.58, 0.78, 0.14, 0.38, '#171a1b')
    add(-0.34, 0.1, 0.64, 0.08, 0.12, 0.04, '#e2e6e1')
  } else {
    add(0, 0.35, 0, 2.1, 1.25, 0.18, '#202729')
    add(0, 0.47, 0.11, 1.78, 0.91, 0.04, '#467780')
    add(0, 0.05, -0.1, 0.18, 0.34, 0.18, '#67645c')
  }
  return group
}
