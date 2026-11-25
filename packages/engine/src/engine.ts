import * as THREE from 'three'

import { TILE_SIZE, uvRect } from './atlas'
import { FixedStep } from './fixed-step'
import { nearestNpc, type Npc } from './interaction'
import { KeyboardInput } from './input'
import { move, type Vec2 } from './movement'
import {
  createHeroTexture,
  createNpcTexture,
  createTileTexture,
  TILE_ATLAS_COLUMNS,
  TILE_ATLAS_ROWS,
} from './placeholder-art'
import {
  FACING_ROW,
  facingFrom,
  SPRITE_COLUMNS,
  SPRITE_ROWS,
  walkFrame,
  type Facing,
} from './sprite-animation'
import type { TileMap } from './tile-map'
import { integerZoom, snapToPixel } from './view'

/** Quantos tiles queremos ver na altura da tela (o zoom inteiro se aproxima disso). */
const TARGET_TILES_HIGH = 12
const PLAYER_SPEED = 4
const FIXED_STEP = 1 / 60
/** Os pés do sprite ficam um pouco abaixo do centro da caixa de colisão. */
const SPRITE_LIFT = 0.25

export interface EngineOptions {
  readonly canvas: HTMLCanvasElement
  readonly map: TileMap
  readonly spawn: Vec2
  readonly npcs?: readonly Npc[]
  /** Chamado quando o herói chega perto de um NPC (id) ou se afasta (undefined). */
  readonly onNearbyChange?: (npcId: string | undefined) => void
  /** Chamado quando o jogador aperta E ou Enter perto de um NPC. */
  readonly onInteract?: (npcId: string) => void
}

const ZERO: Vec2 = { x: 0, y: 0 }

/** Motor 2D top-down: câmera ortográfica pixel-perfect, mapa em tiles e um herói animado. */
export class Engine {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera: THREE.OrthographicCamera
  private readonly hero: THREE.Mesh
  private readonly heroUv: THREE.BufferAttribute
  private readonly disposables: { dispose(): void }[] = []
  private readonly input = new KeyboardInput(window, () => !this.paused)
  private readonly stepper = new FixedStep(FIXED_STEP)
  private readonly map: TileMap
  private readonly resizeObserver: ResizeObserver
  private position: Vec2
  private facing: Facing = 'down'
  private walkTime = 0
  private paused = false
  private nearbyId: string | undefined
  private pixelsPerUnit = TILE_SIZE
  private lastTime = 0
  private frame = 0

  constructor(private readonly options: EngineOptions) {
    this.map = options.map
    this.position = options.spawn

    this.renderer = new THREE.WebGLRenderer({ canvas: options.canvas, antialias: false })
    this.renderer.setClearColor(0x0b0a1a)
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
    this.camera.position.z = 10

    this.scene.add(this.buildTileMesh())
    this.hero = this.buildHero()
    this.heroUv = this.hero.geometry.getAttribute('uv') as THREE.BufferAttribute
    this.scene.add(this.hero)
    this.buildNpcs()

    this.resizeObserver = new ResizeObserver(() => {
      this.resize()
    })
    this.resizeObserver.observe(options.canvas)
    this.resize()
  }

  start(): void {
    this.lastTime = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  /** Congela o herói e ignora a tecla de interação (usado durante diálogos). */
  setPaused(paused: boolean): void {
    this.paused = paused
  }

  dispose(): void {
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.input.dispose()
    for (const resource of this.disposables) resource.dispose()
    this.renderer.dispose()
  }

  /** Um único mesh com todos os tiles: uma chamada de desenho para o mapa inteiro. */
  private buildTileMesh(): THREE.Mesh {
    const { width, tiles } = this.map
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    tiles.forEach((id, index) => {
      const x = index % width
      const y = Math.floor(index / width)
      const base = positions.length / 3
      positions.push(x, -y - 1, 0, x + 1, -y - 1, 0, x + 1, -y, 0, x, -y, 0)
      const uv = uvRect(id, TILE_ATLAS_COLUMNS, TILE_ATLAS_ROWS)
      uvs.push(uv.u0, uv.v0, uv.u1, uv.v0, uv.u1, uv.v1, uv.u0, uv.v1)
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    })
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setIndex(indices)
    const texture = createTileTexture()
    const material = new THREE.MeshBasicMaterial({ map: texture })
    this.disposables.push(geometry, texture, material)
    return new THREE.Mesh(geometry, material)
  }

  private buildHero(): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(1, 1)
    const texture = createHeroTexture()
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.5,
    })
    this.disposables.push(geometry, texture, material)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.z = 1
    return mesh
  }

  private buildNpcs(): void {
    const npcs = this.options.npcs ?? []
    if (npcs.length === 0) return
    const geometry = new THREE.PlaneGeometry(1, 1)
    const texture = createNpcTexture()
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.5,
    })
    this.disposables.push(geometry, texture, material)
    for (const npc of npcs) {
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.set(npc.x, -npc.y + SPRITE_LIFT, 0.9)
      this.scene.add(mesh)
    }
  }

  private resize(): void {
    const { clientWidth, clientHeight } = this.options.canvas
    if (clientWidth === 0 || clientHeight === 0) return
    const ratio = window.devicePixelRatio
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(clientWidth, clientHeight, false)
    const deviceHeight = clientHeight * ratio
    const zoom = integerZoom(deviceHeight, TILE_SIZE, TARGET_TILES_HIGH)
    this.pixelsPerUnit = zoom * TILE_SIZE
    const halfHeight = deviceHeight / (2 * this.pixelsPerUnit)
    const halfWidth = (clientWidth * ratio) / (2 * this.pixelsPerUnit)
    this.camera.left = -halfWidth
    this.camera.right = halfWidth
    this.camera.top = halfHeight
    this.camera.bottom = -halfHeight
    this.camera.updateProjectionMatrix()
  }

  private updateInteraction(): void {
    const near = nearestNpc(this.position, this.options.npcs ?? [])?.id
    if (near !== this.nearbyId) {
      this.nearbyId = near
      this.options.onNearbyChange?.(near)
    }
    if (this.input.consumeInteract() && near !== undefined) this.options.onInteract?.(near)
  }

  private updateHeroFrame(moving: boolean): void {
    const column = walkFrame(this.walkTime, moving)
    const uv = uvRect(
      FACING_ROW[this.facing] * SPRITE_COLUMNS + column,
      SPRITE_COLUMNS,
      SPRITE_ROWS,
    )
    // PlaneGeometry: vértices na ordem topo-esq, topo-dir, base-esq, base-dir.
    this.heroUv.setXY(0, uv.u0, uv.v1)
    this.heroUv.setXY(1, uv.u1, uv.v1)
    this.heroUv.setXY(2, uv.u0, uv.v0)
    this.heroUv.setXY(3, uv.u1, uv.v0)
    this.heroUv.needsUpdate = true
  }

  private readonly tick = (now: number): void => {
    const frameSeconds = Math.min((now - this.lastTime) / 1000, 0.25)
    this.lastTime = now
    const steps = this.stepper.advance(frameSeconds)
    const direction = this.paused ? ZERO : this.input.direction()
    for (let i = 0; i < steps; i++) {
      this.position = move(
        this.map,
        this.position,
        direction,
        PLAYER_SPEED,
        FIXED_STEP,
        this.options.npcs,
      )
    }
    this.updateInteraction()
    this.facing = facingFrom(direction, this.facing)
    const moving = direction.x !== 0 || direction.y !== 0
    if (moving) this.walkTime += frameSeconds
    this.updateHeroFrame(moving)

    const x = snapToPixel(this.position.x, this.pixelsPerUnit)
    const y = snapToPixel(-this.position.y + SPRITE_LIFT, this.pixelsPerUnit)
    this.hero.position.set(x, y, 1)
    this.camera.position.set(x, y, 10)
    this.renderer.render(this.scene, this.camera)
    this.frame = requestAnimationFrame(this.tick)
  }
}
