import * as THREE from 'three'

import { disposeTree, setSpriteText, textSprite } from './text-sprite'

export type CircuitKind = 'switch' | 'gate' | 'lamp' | 'display'

/** Um bloco do circuito. `x` cresce para a direita e `y` para cima, em unidades do tabuleiro. */
export interface CircuitNodeSpec {
  readonly id: string
  readonly kind: CircuitKind
  readonly x: number
  readonly y: number
}

/** Um fio que leva o sinal de `from` para `to`. */
export interface CircuitWireSpec {
  readonly from: string
  readonly to: string
}

export interface CircuitNodeState {
  /** O sinal (bit) do bloco está ligado. */
  readonly on: boolean
  /** Texto principal: o nome da porta, a letra do interruptor, etc. */
  readonly label: string
  /** Texto grande de um visor (número, letra). */
  readonly text?: string
  /** Porta ainda sem escolha: aparece vazia, como um encaixe. */
  readonly empty?: boolean
  /** Marca de conferência embaixo do bloco. */
  readonly mark?: 'ok' | 'bad' | 'select'
}

const OFF = 0x2a2c58
const ON = 0xfbbf24
const VIOLET = 0x7c5cff
const WIRE_OFF = 0x3b3f72
const HALF: Readonly<Record<CircuitKind, number>> = {
  switch: 0.45,
  gate: 0.75,
  lamp: 0.4,
  display: 1,
}
const WIRE_Y = 0.14
const PULSES = 3
const PULSE_SPEED = 1.3
const FOV = 40

const LABEL = { color: '#e2e8f0', size: 50 }
const BIT_ON = { color: '#fde68a', size: 62, width: 96, height: 96 }
const BIT_OFF = { color: '#64748b', size: 62, width: 96, height: 96 }
const SHOW_ON = { color: '#fde68a', size: 84, width: 256, height: 128 }
const SHOW_OFF = { color: '#94a3b8', size: 84, width: 256, height: 128 }

interface WireView {
  readonly from: string
  readonly to: string
  readonly path: THREE.Vector3[]
  readonly length: number
  readonly body: THREE.Mesh[]
  readonly pulses: THREE.Mesh[]
  on: boolean
}

class NodeView {
  readonly group = new THREE.Group()
  /** Peças em que o clique conta como "escolher este bloco". */
  readonly pick: THREE.Object3D[] = []
  private readonly body: THREE.Mesh
  private readonly bodyMaterial: THREE.MeshStandardMaterial
  private readonly label: THREE.Sprite
  private readonly bit: THREE.Sprite
  private readonly ring: THREE.Mesh
  private lever?: THREE.Group
  private bulb?: THREE.Mesh
  private shownLabel = ''
  private shownBit = ''
  private bob = 0

  constructor(
    readonly spec: CircuitNodeSpec,
    center: THREE.Vector2,
  ) {
    this.group.position.set(spec.x - center.x, 0, -(spec.y - center.y))
    this.bodyMaterial = new THREE.MeshStandardMaterial({
      color: OFF,
      roughness: 0.55,
      metalness: 0.2,
      emissive: 0x000000,
    })
    const shape: Readonly<Record<CircuitKind, [number, number, number]>> = {
      switch: [0.9, 0.22, 0.9],
      gate: [1.5, 0.5, 0.9],
      lamp: [0.8, 0.22, 0.8],
      display: [2, 0.3, 1],
    }
    this.body = new THREE.Mesh(new THREE.BoxGeometry(...shape[spec.kind]), this.bodyMaterial)
    this.body.position.y = shape[spec.kind][1] / 2
    this.body.userData.id = spec.id
    this.group.add(this.body)
    this.pick.push(this.body)

    if (spec.kind === 'switch') {
      const lever = new THREE.Group()
      lever.position.y = 0.22
      const stick = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.7, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.5, roughness: 0.3 }),
      )
      stick.position.y = 0.35
      const knob = new THREE.Mesh(
        new THREE.SphereGeometry(0.17, 16, 12),
        new THREE.MeshStandardMaterial({ color: ON, emissive: 0x000000 }),
      )
      knob.position.y = 0.74
      stick.userData.id = spec.id
      knob.userData.id = spec.id
      lever.add(stick, knob)
      this.lever = lever
      this.group.add(lever)
      this.pick.push(stick, knob)
    } else if (spec.kind === 'lamp') {
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.2, 0.3, 12),
        new THREE.MeshStandardMaterial({ color: 0x475569 }),
      )
      stem.position.y = 0.37
      this.bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 24, 16),
        new THREE.MeshStandardMaterial({ color: 0x3a3a52, emissive: 0x000000, roughness: 0.3 }),
      )
      this.bulb.position.y = 0.72
      this.group.add(stem, this.bulb)
    }

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.74, 32),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true }),
    )
    this.ring.rotation.x = -Math.PI / 2
    this.ring.position.y = 0.02
    this.ring.visible = false
    this.group.add(this.ring)

    const tall = spec.kind === 'gate' ? 0.95 : spec.kind === 'display' ? 1.45 : 1.45
    this.label = textSprite('', LABEL, 0.62)
    this.label.position.set(0, tall, 0)
    this.bit = textSprite('0', BIT_OFF, 0.5)
    this.bit.position.set(0, 0.35, 0.78)
    this.group.add(this.label, this.bit)
    if (spec.kind === 'display') this.bit.visible = false
  }

  update(state: CircuitNodeState, dt: number): void {
    const { kind } = this.spec
    const on = state.on
    const text = kind === 'display' ? (state.text ?? '') : state.label
    const labelKey = `${text}|${on ? '1' : '0'}|${state.empty === true ? 'e' : ''}`
    if (labelKey !== this.shownLabel) {
      this.shownLabel = labelKey
      const style = kind === 'display' ? (on ? SHOW_ON : SHOW_OFF) : LABEL
      setSpriteText(this.label, text, style)
      if (kind === 'display') {
        this.label.scale.set(1.9, 0.95, 1)
      }
    }
    const bitKey = on ? '1' : '0'
    if (bitKey !== this.shownBit) {
      this.shownBit = bitKey
      setSpriteText(this.bit, bitKey, on ? BIT_ON : BIT_OFF)
    }

    const empty = state.empty === true
    this.bodyMaterial.transparent = empty
    this.bodyMaterial.opacity = empty ? 0.3 : 1
    if (kind === 'gate') {
      this.bodyMaterial.color.setHex(on ? VIOLET : OFF)
      this.bodyMaterial.emissive.setHex(on ? 0x2a1f66 : 0x000000)
    } else if (kind === 'display') {
      this.bodyMaterial.color.setHex(0x16264a)
      this.bodyMaterial.emissive.setHex(on ? 0x0b3a5a : 0x000000)
    } else if (kind === 'switch') {
      this.bodyMaterial.color.setHex(on ? 0x4b3fa0 : OFF)
    } else {
      this.bodyMaterial.color.setHex(0x33345e)
    }

    if (this.lever) {
      const target = on ? 0.55 : -0.55
      this.lever.rotation.z += (target - this.lever.rotation.z) * Math.min(1, dt * 14)
      const knob = this.lever.children.at(1)
      if (knob instanceof THREE.Mesh) {
        const material = knob.material as THREE.MeshStandardMaterial
        material.emissive.setHex(on ? 0x8a5a00 : 0x000000)
      }
    }
    if (this.bulb) {
      const material = this.bulb.material as THREE.MeshStandardMaterial
      material.color.setHex(on ? ON : 0x3a3a52)
      material.emissive.setHex(on ? 0xf59e0b : 0x000000)
      material.emissiveIntensity = on ? 1.1 : 0
      this.bob += dt
      this.bulb.scale.setScalar(on ? 1 + Math.sin(this.bob * 6) * 0.04 : 1)
    }

    this.ring.visible = state.mark !== undefined
    if (state.mark) {
      ;(this.ring.material as THREE.MeshBasicMaterial).color.setHex(
        state.mark === 'ok' ? 0x34d399 : state.mark === 'bad' ? 0xfb7185 : 0xfbbf24,
      )
    }
  }
}

/** Bancada 3D de circuito: interruptores, portas e lâmpadas ligados por fios com sinais que correm. */
export class CircuitView {
  /** Chamado com o id do bloco quando o jogador clica num interruptor ou numa porta. */
  onPick?: (id: string) => void

  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80)
  private readonly raycaster = new THREE.Raycaster()
  private readonly world = new THREE.Group()
  private nodes = new Map<string, NodeView>()
  private wires: WireView[] = []
  private states: Readonly<Partial<Record<string, CircuitNodeState>>> = {}
  private extent = new THREE.Vector2(8, 4)
  private yaw = 0
  private pitch = 0.95
  private time = 0
  private frame = 0
  private last = 0
  /** Com `true` a cena para de ser desenhada (a aba do jogo está escondida). */
  paused = false
  private width = 1
  private height = 1
  private readonly cleanup: (() => void)[] = []

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.3))
    const sun = new THREE.DirectionalLight(0xffffff, 2.1)
    sun.position.set(3, 8, 5)
    this.scene.add(sun)
    this.scene.add(this.world)

    let startX = 0
    let startY = 0
    let lastX = 0
    let lastY = 0
    let pressed = false
    let dragged = false
    const down = (event: PointerEvent): void => {
      pressed = true
      dragged = false
      startX = lastX = event.clientX
      startY = lastY = event.clientY
      canvas.setPointerCapture(event.pointerId)
    }
    const move = (event: PointerEvent): void => {
      if (!pressed) {
        canvas.style.cursor = this.pickAt(event) ? 'pointer' : 'grab'
        return
      }
      if (Math.hypot(event.clientX - startX, event.clientY - startY) > 5) dragged = true
      if (!dragged) return
      this.yaw = Math.min(0.9, Math.max(-0.9, this.yaw - (event.clientX - lastX) * 0.006))
      this.pitch = Math.min(1.35, Math.max(0.35, this.pitch + (event.clientY - lastY) * 0.006))
      lastX = event.clientX
      lastY = event.clientY
    }
    const up = (event: PointerEvent): void => {
      if (pressed && !dragged) {
        const id = this.pickAt(event)
        if (id !== undefined) this.onPick?.(id)
      }
      pressed = false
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

  /** Monta o circuito: troca os blocos e fios que estavam na tela. */
  setLayout(nodes: readonly CircuitNodeSpec[], wires: readonly CircuitWireSpec[]): void {
    this.clear()
    if (nodes.length === 0) return
    const xs = nodes.map((node) => node.x)
    const ys = nodes.map((node) => node.y)
    const minX = Math.min(...xs) - 1.2
    const maxX = Math.max(...xs) + 1.2
    const minY = Math.min(...ys) - 1
    const maxY = Math.max(...ys) + 1
    const center = new THREE.Vector2((minX + maxX) / 2, (minY + maxY) / 2)
    this.extent.set(maxX - minX, maxY - minY)

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(this.extent.x, 0.1, this.extent.y),
      new THREE.MeshStandardMaterial({ color: 0x10132b, roughness: 0.9 }),
    )
    board.position.y = -0.06
    this.world.add(board)

    for (const spec of nodes) {
      const view = new NodeView(spec, center)
      this.nodes.set(spec.id, view)
      this.world.add(view.group)
    }

    const incoming = new Map<string, number>()
    for (const wire of wires) incoming.set(wire.to, (incoming.get(wire.to) ?? 0) + 1)
    const seen = new Map<string, number>()
    for (const wire of wires) {
      const from = this.nodes.get(wire.from)
      const to = this.nodes.get(wire.to)
      if (!from || !to) continue
      const index = seen.get(wire.to) ?? 0
      seen.set(wire.to, index + 1)
      const count = incoming.get(wire.to) ?? 1
      const spread = (index - (count - 1) / 2) * 0.32
      const start = new THREE.Vector3(
        from.group.position.x + HALF[from.spec.kind],
        WIRE_Y,
        from.group.position.z,
      )
      const end = new THREE.Vector3(
        to.group.position.x - HALF[to.spec.kind],
        WIRE_Y,
        to.group.position.z + spread,
      )
      const mid = (start.x + end.x) / 2
      const path = [
        start,
        new THREE.Vector3(mid, WIRE_Y, start.z),
        new THREE.Vector3(mid, WIRE_Y, end.z),
        end,
      ]
      this.wires.push(this.buildWire(wire, path))
    }
    this.fit()
    this.setStates(this.states)
  }

  /** Atualiza o estado de cada bloco (sinal, texto, marcas). Os fios seguem o sinal da origem. */
  setStates(states: Readonly<Partial<Record<string, CircuitNodeState>>>): void {
    this.states = states
    for (const wire of this.wires) wire.on = states[wire.from]?.on === true
  }

  resize(width: number, height: number): void {
    this.width = width
    this.height = height
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.fit()
  }

  private buildWire(spec: CircuitWireSpec, path: THREE.Vector3[]): WireView {
    const body: THREE.Mesh[] = []
    let length = 0
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path.at(i)
      const b = path.at(i + 1)
      if (!a || !b) continue
      const size = a.distanceTo(b)
      if (size < 0.001) continue
      length += size
      const horizontal = Math.abs(b.x - a.x) > Math.abs(b.z - a.z)
      const segment = new THREE.Mesh(
        new THREE.BoxGeometry(
          horizontal ? size + 0.08 : 0.08,
          0.06,
          horizontal ? 0.08 : size + 0.08,
        ),
        new THREE.MeshStandardMaterial({ color: WIRE_OFF }),
      )
      segment.position.copy(a).lerp(b, 0.5)
      this.world.add(segment)
      body.push(segment)
    }
    const pulses: THREE.Mesh[] = []
    for (let i = 0; i < PULSES; i++) {
      const pulse = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfff1b8 }),
      )
      pulse.visible = false
      this.world.add(pulse)
      pulses.push(pulse)
    }
    return { from: spec.from, to: spec.to, path, length, body, pulses, on: false }
  }

  private pointAlong(wire: WireView, distance: number): THREE.Vector3 {
    let left = distance
    for (let i = 0; i + 1 < wire.path.length; i++) {
      const a = wire.path.at(i)
      const b = wire.path.at(i + 1)
      if (!a || !b) continue
      const size = a.distanceTo(b)
      if (left <= size || i + 2 >= wire.path.length) {
        return a.clone().lerp(b, size === 0 ? 0 : Math.min(1, left / size))
      }
      left -= size
    }
    return wire.path.at(-1)?.clone() ?? new THREE.Vector3()
  }

  private pickAt(event: PointerEvent): string | undefined {
    const rect = this.canvas.getBoundingClientRect()
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -(((event.clientY - rect.top) / rect.height) * 2 - 1),
    )
    this.raycaster.setFromCamera(pointer, this.camera)
    const parts = [...this.nodes.values()].flatMap((node) =>
      node.spec.kind === 'switch' || node.spec.kind === 'gate' ? node.pick : [],
    )
    const hit = this.raycaster.intersectObjects(parts, false).at(0)
    const id: unknown = hit?.object.userData.id
    return typeof id === 'string' ? id : undefined
  }

  /** Afasta a câmera até o tabuleiro inteiro caber na tela. */
  private distance(): number {
    const tan = Math.tan((FOV * Math.PI) / 360)
    const byHeight = (this.extent.y * 0.9 + 2) / 2 / tan
    const byWidth = (this.extent.x + 0.6) / 2 / (tan * this.camera.aspect)
    return Math.max(byHeight, byWidth) * 1.06
  }

  private fit(): void {
    this.camera.aspect = this.width / this.height
    this.camera.updateProjectionMatrix()
  }

  private clear(): void {
    for (const child of [...this.world.children]) {
      this.world.remove(child)
      disposeTree(child)
    }
    this.nodes = new Map()
    this.wires = []
  }

  private readonly loop = (now: number): void => {
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    this.time += dt
    const yaw = this.yaw + Math.sin(this.time * 0.3) * 0.05
    const distance = this.distance()
    this.camera.position.set(
      Math.sin(yaw) * Math.cos(this.pitch) * distance,
      Math.sin(this.pitch) * distance,
      Math.cos(yaw) * Math.cos(this.pitch) * distance,
    )
    this.camera.lookAt(0, 0, 0)
    for (const [id, node] of this.nodes) {
      const state = this.states[id]
      if (state) node.update(state, dt)
    }
    for (const wire of this.wires) {
      for (const segment of wire.body) {
        ;(segment.material as THREE.MeshStandardMaterial).color.setHex(wire.on ? ON : WIRE_OFF)
        ;(segment.material as THREE.MeshStandardMaterial).emissive.setHex(
          wire.on ? 0x6b4300 : 0x000000,
        )
      }
      wire.pulses.forEach((pulse, index) => {
        pulse.visible = wire.on && wire.length > 0
        if (!pulse.visible) return
        const travelled = (this.time * PULSE_SPEED + (index / PULSES) * wire.length) % wire.length
        pulse.position.copy(this.pointAlong(wire, travelled))
      })
    }
    if (!this.paused) this.renderer.render(this.scene, this.camera)
    this.frame = requestAnimationFrame(this.loop)
  }

  dispose(): void {
    cancelAnimationFrame(this.frame)
    for (const undo of this.cleanup) undo()
    this.clear()
    this.renderer.dispose()
  }
}
