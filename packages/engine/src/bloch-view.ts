import * as THREE from 'three'

/** Posição na esfera de Bloch (mesma convenção do pacote quântico). */
export interface BlochPoint {
  readonly x: number
  readonly y: number
  readonly z: number
}

const ARROW = 0xfbbf24
const TARGET = 0x67e8f9
const LINES = 0x6d5bd0
const SPACING = 2.7
const TRAIL = 48

/** Bloch (x, y, z) -> cena Three (y para a direita, z para cima, x para perto de quem olha). */
const toScene = (point: BlochPoint): THREE.Vector3 => new THREE.Vector3(point.y, point.z, point.x)

function label(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 64
  const context = canvas.getContext('2d')
  if (context) {
    context.font = 'bold 34px monospace'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillStyle = color
    context.fillText(text, 64, 32)
  }
  const texture = new THREE.CanvasTexture(canvas)
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }),
  )
  sprite.scale.set(0.9, 0.45, 1)
  return sprite
}

function circle(axis: 'x' | 'y' | 'z'): THREE.LineLoop {
  const points: THREE.Vector3[] = []
  for (let i = 0; i < 96; i++) {
    const angle = (i / 96) * Math.PI * 2
    const a = Math.cos(angle)
    const b = Math.sin(angle)
    points.push(
      axis === 'y'
        ? new THREE.Vector3(a, 0, b)
        : axis === 'x'
          ? new THREE.Vector3(0, a, b)
          : new THREE.Vector3(a, b, 0),
    )
  }
  return new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: LINES, transparent: true, opacity: 0.55 }),
  )
}

/** Uma esfera de Bloch com a seta do estado, o alvo fantasma e o rastro por onde a seta passou. */
class Sphere {
  readonly group = new THREE.Group()
  /** Posição desenhada (suavizada) e posição desejada. */
  readonly shown = new THREE.Vector3(0, 1, 0)
  readonly wanted = new THREE.Vector3(0, 1, 0)
  private readonly arrow: THREE.Group
  private readonly shaft: THREE.Mesh
  private readonly head: THREE.Mesh
  private readonly dot: THREE.Mesh
  private readonly targetMarker: THREE.Group
  private readonly trail: THREE.Line
  private readonly trailPoints: THREE.Vector3[] = []

  constructor() {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 24),
      new THREE.MeshBasicMaterial({
        color: 0x2a2470,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      }),
    )
    this.group.add(shell, circle('y'), circle('x'), circle('z'))

    const axis = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -1.15, 0),
        new THREE.Vector3(0, 1.15, 0),
        new THREE.Vector3(-1.15, 0, 0),
        new THREE.Vector3(1.15, 0, 0),
        new THREE.Vector3(0, 0, -1.15),
        new THREE.Vector3(0, 0, 1.15),
      ]),
      new THREE.LineBasicMaterial({ color: LINES, transparent: true, opacity: 0.35 }),
    )
    this.group.add(axis)

    const labels: [string, THREE.Vector3, string][] = [
      ['|0⟩', new THREE.Vector3(0, 1.38, 0), '#e2e8f0'],
      ['|1⟩', new THREE.Vector3(0, -1.38, 0), '#e2e8f0'],
      ['|+⟩', new THREE.Vector3(0, 0, 1.42), '#a78bfa'],
      ['|−⟩', new THREE.Vector3(0, 0, -1.42), '#a78bfa'],
      ['|+i⟩', new THREE.Vector3(1.45, 0, 0), '#7ff0c0'],
      ['|−i⟩', new THREE.Vector3(-1.45, 0, 0), '#7ff0c0'],
    ]
    for (const [text, position, color] of labels) {
      const sprite = label(text, color)
      sprite.position.copy(position)
      this.group.add(sprite)
    }

    const material = new THREE.MeshBasicMaterial({ color: ARROW })
    this.shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 10), material)
    this.head = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 14), material)
    this.arrow = new THREE.Group()
    this.arrow.add(this.shaft, this.head)
    this.dot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), material)
    this.group.add(this.arrow, this.dot)

    this.targetMarker = new THREE.Group()
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.025, 8, 24),
      new THREE.MeshBasicMaterial({ color: TARGET }),
    )
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshBasicMaterial({ color: TARGET }),
    )
    this.targetMarker.add(ring, core)
    this.targetMarker.visible = false
    this.group.add(this.targetMarker)

    this.trail = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: ARROW, transparent: true, opacity: 0.5 }),
    )
    this.group.add(this.trail)
  }

  setTarget(point: BlochPoint | undefined, camera: THREE.Camera): void {
    this.targetMarker.visible = point !== undefined
    if (!point) return
    this.targetMarker.position.copy(toScene(point))
    this.targetMarker.quaternion.copy(camera.quaternion)
  }

  facing(camera: THREE.Camera): void {
    this.targetMarker.quaternion.copy(camera.quaternion)
  }

  /** Aproxima a seta do lugar desejado, e desenha. */
  update(dt: number): void {
    const k = 1 - Math.exp(-dt * 9)
    this.shown.lerp(this.wanted, k)
    const length = this.shown.length()
    if (length > 0.04) {
      this.arrow.visible = true
      const direction = this.shown.clone().normalize()
      this.arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction)
      const shaftLength = Math.max(0.01, length - 0.26)
      this.shaft.scale.set(1, shaftLength, 1)
      this.shaft.position.set(0, shaftLength / 2, 0)
      this.head.position.set(0, shaftLength + 0.13, 0)
      this.dot.visible = false
    } else {
      this.arrow.visible = false
      this.dot.visible = true
      this.dot.position.set(0, 0, 0)
    }
    const tip = this.shown.clone()
    const last = this.trailPoints.at(-1)
    if (!last || last.distanceTo(tip) > 0.012) {
      this.trailPoints.push(tip)
      if (this.trailPoints.length > TRAIL) this.trailPoints.shift()
      this.trail.geometry.setFromPoints(this.trailPoints)
    }
  }

  clearTrail(): void {
    this.trailPoints.length = 0
    this.trail.geometry.setFromPoints([])
  }

  dispose(): void {
    this.group.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
        const part: {
          geometry: THREE.BufferGeometry
          material: THREE.Material | THREE.Material[]
        } = object
        part.geometry.dispose()
        for (const m of Array.isArray(part.material) ? part.material : [part.material]) m.dispose()
      } else if (object instanceof THREE.Sprite) {
        object.material.map?.dispose()
        object.material.dispose()
      }
    })
  }
}

/**
 * Esferas de Bloch em 3D. O jogador arrasta para girar a câmera, e a seta de cada qubit desliza
 * suavemente para o estado novo. Com 2 qubits aparecem duas esferas lado a lado.
 */
export class BlochView {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50)
  private spheres: Sphere[] = []
  private frame = 0
  private last = 0
  /** Ângulos da câmera em volta das esferas. */
  private yaw = 0.7
  private pitch = 0.32
  private dragging = false
  private idle = 0
  private readonly cleanup: (() => void)[] = []

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
    this.setCount(1)

    let x = 0
    let y = 0
    const down = (event: PointerEvent): void => {
      this.dragging = true
      x = event.clientX
      y = event.clientY
      canvas.setPointerCapture(event.pointerId)
    }
    const move = (event: PointerEvent): void => {
      if (!this.dragging) return
      this.yaw -= (event.clientX - x) * 0.008
      this.pitch = Math.min(1.4, Math.max(-1.4, this.pitch + (event.clientY - y) * 0.008))
      x = event.clientX
      y = event.clientY
      this.idle = 0
    }
    const up = (): void => {
      this.dragging = false
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    this.cleanup.push(() => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
    })
    this.resize(canvas.width, canvas.height)
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.loop)
  }

  /** Quantas esferas mostrar (1 ou 2). Reaproveita as que já existem. */
  setCount(count: number): void {
    while (this.spheres.length > count) this.spheres.pop()?.dispose()
    while (this.spheres.length < count) this.spheres.push(new Sphere())
    this.scene.clear()
    this.spheres.forEach((sphere, index) => {
      sphere.group.position.x = (index - (count - 1) / 2) * SPACING
      this.scene.add(sphere.group)
    })
  }

  /** Para onde cada seta deve apontar (uma por esfera). */
  setVectors(vectors: readonly BlochPoint[]): void {
    this.spheres.forEach((sphere, index) => {
      const point = vectors.at(index)
      if (point) sphere.wanted.copy(toScene(point))
    })
  }

  /** Alvo fantasma de cada esfera, ou `undefined` para esconder. */
  setTargets(targets: readonly (BlochPoint | undefined)[]): void {
    this.spheres.forEach((sphere, index) => {
      sphere.setTarget(targets.at(index), this.camera)
    })
  }

  /** Apaga o rastro (ao começar de novo). */
  resetTrail(): void {
    for (const sphere of this.spheres) sphere.clearTrail()
  }

  /** Coloca a seta direto no estado, sem deslizar. */
  snap(vectors: readonly BlochPoint[]): void {
    this.setVectors(vectors)
    for (const sphere of this.spheres) sphere.shown.copy(sphere.wanted)
    this.resetTrail()
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private readonly loop = (now: number): void => {
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    this.idle += dt
    if (!this.dragging && this.idle > 4) this.yaw += dt * 0.12
    const distance = this.spheres.length > 1 ? 8.6 : 5.4
    this.camera.position.set(
      Math.sin(this.yaw) * Math.cos(this.pitch) * distance,
      Math.sin(this.pitch) * distance,
      Math.cos(this.yaw) * Math.cos(this.pitch) * distance,
    )
    this.camera.lookAt(0, 0, 0)
    for (const sphere of this.spheres) {
      sphere.update(dt)
      sphere.facing(this.camera)
    }
    this.renderer.render(this.scene, this.camera)
    this.frame = requestAnimationFrame(this.loop)
  }

  dispose(): void {
    cancelAnimationFrame(this.frame)
    for (const undo of this.cleanup) undo()
    for (const sphere of this.spheres) sphere.dispose()
    this.spheres = []
    this.renderer.dispose()
  }
}
