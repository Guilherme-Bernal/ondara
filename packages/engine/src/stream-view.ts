import * as THREE from 'three'

import { textSprite, textTexture } from './text-sprite'

/** Como destacar um bit: virou no canal, está errado ou está certo. */
export type StreamMark = 'flip' | 'bad' | 'good'

/** Uma fileira de bits: a mensagem, o que foi enviado, o que chegou ou o que foi lido. */
export interface StreamRow {
  readonly label: string
  readonly bits: readonly number[]
  /** De quantos em quantos bits deixar um vão, para mostrar os grupos de repetição. */
  readonly group: number
  readonly marks?: readonly (StreamMark | undefined)[]
  /** Segundos até o primeiro bit da fileira aparecer. */
  readonly delay: number
}

const SPACING = 0.58
const GAP = 0.28
const ROW_DEPTH = 1.25
const BIT_INTERVAL = 0.045
const COLORS = { zero: 0x2f3a78, one: 0xfbbf24, flip: 0xfb7185, bad: 0xfb7185, good: 0x34d399 }
const FOV = 40

interface Cube {
  readonly mesh: THREE.Mesh
  readonly home: THREE.Vector3
  readonly appearAt: number
  readonly mark: StreamMark | undefined
}

const easeOutBack = (t: number): number => {
  const c = 1.70158
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2)
}

/** Fileiras de cubos 3D que surgem em sequência: serve para mostrar uma mensagem atravessando um canal com ruído. */
export class StreamView {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80)
  private readonly group = new THREE.Group()
  private readonly cubeGeometry = new THREE.BoxGeometry(0.5, 0.5, 0.5)
  private readonly digits = [
    new THREE.SpriteMaterial({
      map: textTexture('0', { color: '#94a3b8', size: 70, width: 96, height: 96 }),
      transparent: true,
      depthTest: false,
    }),
    new THREE.SpriteMaterial({
      map: textTexture('1', { color: '#1f1300', size: 70, width: 96, height: 96 }),
      transparent: true,
      depthTest: false,
    }),
  ] as const
  private cubes: Cube[] = []
  private disposables: { dispose(): void }[] = []
  private extent = new THREE.Vector2(10, 4)
  private time = 0
  private frame = 0
  private last = 0
  /** Com `true` a cena para de ser desenhada (a aba do jogo está escondida). */
  paused = false
  private width = 1
  private height = 1
  private yaw = 0
  private pitch = 1.0

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.4))
    const sun = new THREE.DirectionalLight(0xffffff, 2)
    sun.position.set(2, 8, 4)
    this.scene.add(sun, this.group)
    this.resize(canvas.width, canvas.height)
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.loop)
  }

  /** Monta as fileiras. Os bits aparecem um a um, a partir do `delay` de cada fileira. */
  setRows(rows: readonly StreamRow[]): void {
    this.clear()
    const widths = rows.map((row) => this.widthOf(row))
    const widest = Math.max(4, ...widths)
    const depth = rows.length * ROW_DEPTH
    this.extent.set(widest + 2.8, depth + 0.5)
    rows.forEach((row, r) => {
      const z = r * ROW_DEPTH - depth / 2 + ROW_DEPTH / 2
      const rowWidth = widths.at(r) ?? 0
      const number = textSprite(
        String(r + 1),
        { color: '#a78bfa', size: 80, width: 96, height: 96 },
        0.8,
      )
      number.position.set(-rowWidth / 2 - 0.55, 0.3, z)
      this.group.add(number)
      this.disposables.push(number.material)
      row.bits.forEach((bit, i) => {
        const material = new THREE.MeshStandardMaterial({ color: COLORS.zero, roughness: 0.5 })
        const mark = row.marks?.at(i)
        if (mark) {
          material.color.setHex(COLORS[mark])
          material.emissive.setHex(0x601020)
        } else if (bit === 1) {
          material.color.setHex(COLORS.one)
          material.emissive.setHex(0x4a3200)
        }
        this.disposables.push(material)
        const mesh = new THREE.Mesh(this.cubeGeometry, material)
        const x = -rowWidth / 2 + i * SPACING + Math.floor(i / row.group) * GAP + 0.25
        const home = new THREE.Vector3(x, 0.25, z)
        mesh.position.copy(home)
        mesh.scale.setScalar(0.001)
        const digit = new THREE.Sprite(this.digits[bit === 1 ? 1 : 0])
        digit.scale.set(0.42, 0.42, 1)
        digit.position.set(0, 0.62, 0)
        digit.renderOrder = 10
        mesh.add(digit)
        this.group.add(mesh)
        this.cubes.push({ mesh, home, appearAt: this.time + row.delay + i * BIT_INTERVAL, mark })
      })
    })
  }

  resize(width: number, height: number): void {
    this.width = width
    this.height = height
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private widthOf(row: StreamRow): number {
    const count = row.bits.length
    return count * SPACING + Math.max(0, Math.ceil(count / row.group) - 1) * GAP
  }

  private distance(): number {
    const tan = Math.tan((FOV * Math.PI) / 360)
    const aspect = this.width / this.height
    const byHeight = (this.extent.y + 1.6) / 2 / tan
    const byWidth = this.extent.x / 2 / (tan * aspect)
    return Math.max(byHeight, byWidth)
  }

  private clear(): void {
    for (const child of [...this.group.children]) this.group.remove(child)
    for (const item of this.disposables) item.dispose()
    this.disposables = []
    this.cubes = []
  }

  private readonly loop = (now: number): void => {
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    this.time += dt
    const yaw = this.yaw + Math.sin(this.time * 0.25) * 0.04
    const distance = this.distance()
    this.camera.position.set(
      Math.sin(yaw) * Math.cos(this.pitch) * distance,
      Math.sin(this.pitch) * distance,
      Math.cos(yaw) * Math.cos(this.pitch) * distance,
    )
    this.camera.lookAt(0, 0, 0)
    for (const cube of this.cubes) {
      const t = Math.min(1, Math.max(0, (this.time - cube.appearAt) / 0.35))
      cube.mesh.scale.setScalar(t === 0 ? 0.001 : Math.max(0.001, easeOutBack(t)))
      cube.mesh.position.copy(cube.home)
      if (cube.mark === 'flip' && t >= 1) {
        cube.mesh.position.x += Math.sin(this.time * 40) * 0.035
        cube.mesh.position.y += Math.abs(Math.sin(this.time * 7)) * 0.12
      } else if (cube.mark === 'good' && t >= 1) {
        cube.mesh.position.y += Math.abs(Math.sin(this.time * 4 + cube.home.x)) * 0.08
      }
    }
    if (!this.paused) this.renderer.render(this.scene, this.camera)
    this.frame = requestAnimationFrame(this.loop)
  }

  dispose(): void {
    cancelAnimationFrame(this.frame)
    this.clear()
    for (const material of this.digits) {
      material.map?.dispose()
      material.dispose()
    }
    this.cubeGeometry.dispose()
    this.renderer.dispose()
  }
}
