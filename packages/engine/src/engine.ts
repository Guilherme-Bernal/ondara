import * as THREE from 'three'

import { TILE_SIZE, uvRect } from './atlas'
import { FixedStep } from './fixed-step'
import { Follower } from './follower'
import { nearestNpc, zoneAt, type Npc, type Zone } from './interaction'
import { KeyboardInput } from './input'
import { move, type Vec2 } from './movement'
import {
  createHeroTexture,
  createNpcTexture,
  createPetTexture,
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
import { clampCamera, integerZoom, snapToPixel } from './view'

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
  /** Se verdadeiro, o Ket (gato) segue o herói. Pode ser ligado depois com `setPet`. */
  readonly pet?: boolean
  /** Zonas que disparam `onTrigger` quando o herói entra nelas. */
  readonly triggers?: readonly Zone[]
  readonly onTrigger?: (zoneId: string) => void
  /** Chamado quando o herói chega perto de um NPC (id) ou se afasta (undefined). */
  readonly onNearbyChange?: (npcId: string | undefined) => void
  /** Chamado quando o jogador aperta E ou Enter perto de um NPC. */
  readonly onInteract?: (npcId: string) => void
  /** Chamado a cada passo do herói enquanto ele anda (para o som dos passos). */
  readonly onStep?: () => void
}

/** Quantos passos por segundo o herói dá andando. */
const STEPS_PER_SECOND = 4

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
  private readonly blockers: readonly Vec2[]
  private readonly resizeObserver: ResizeObserver
  private position: Vec2
  private follower: Follower
  private petMesh: THREE.Mesh | undefined
  private petUv: THREE.BufferAttribute | undefined
  private facing: Facing = 'down'
  private walkTime = 0
  private paused = false
  private nearbyId: string | undefined
  private insideZoneId: string | undefined
  private pixelsPerUnit = TILE_SIZE
  private halfWidth = 1
  private halfHeight = 1
  private lastTime = 0
  private frame = 0

  constructor(private readonly options: EngineOptions) {
    this.map = options.map
    this.position = options.spawn
    this.follower = new Follower(options.spawn)
    this.blockers = (options.npcs ?? []).filter((npc) => npc.visible !== false)
    // Quem já nasce dentro de uma zona só a dispara depois de sair e entrar de novo.
    this.insideZoneId = zoneAt(options.spawn, options.triggers ?? [])?.id

    this.renderer = new THREE.WebGLRenderer({ canvas: options.canvas, antialias: false })
    this.renderer.setClearColor(0x0b0a1a)
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
    this.camera.position.z = 10

    this.scene.add(this.buildTileMesh())
    this.hero = this.buildHero()
    this.heroUv = this.hero.geometry.getAttribute('uv') as THREE.BufferAttribute
    this.scene.add(this.hero)
    this.buildNpcs()
    if (options.pet === true) this.setPet(true)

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

  /** Posição atual do herói, em tiles (usada para salvar o jogo). */
  getPosition(): Vec2 {
    return this.position
  }

  /** Liga ou desliga o Ket seguindo o herói. */
  setPet(enabled: boolean): void {
    if (enabled && !this.petMesh) {
      const geometry = new THREE.PlaneGeometry(1, 1)
      const texture = createPetTexture()
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        alphaTest: 0.5,
      })
      this.disposables.push(geometry, texture, material)
      this.petMesh = new THREE.Mesh(geometry, material)
      this.petUv = geometry.getAttribute('uv') as THREE.BufferAttribute
      this.follower = new Follower(this.position)
      this.scene.add(this.petMesh)
    } else if (!enabled && this.petMesh) {
      this.scene.remove(this.petMesh)
      this.petMesh = undefined
      this.petUv = undefined
    }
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
    const geometry = new THREE.PlaneGeometry(1, 1)
    this.disposables.push(geometry)
    const materials = new Map<string, THREE.MeshBasicMaterial>()
    for (const npc of this.options.npcs ?? []) {
      if (npc.visible === false) continue
      const look = npc.sprite ?? ''
      let material = materials.get(look)
      if (!material) {
        const texture = createNpcTexture(npc.sprite)
        material = new THREE.MeshBasicMaterial({
          map: texture,
          transparent: true,
          alphaTest: 0.5,
        })
        materials.set(look, material)
        this.disposables.push(texture, material)
      }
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
    this.halfHeight = deviceHeight / (2 * this.pixelsPerUnit)
    this.halfWidth = (clientWidth * ratio) / (2 * this.pixelsPerUnit)
    this.camera.left = -this.halfWidth
    this.camera.right = this.halfWidth
    this.camera.top = this.halfHeight
    this.camera.bottom = -this.halfHeight
    this.camera.updateProjectionMatrix()
  }

  private updateTriggers(): void {
    const zoneId = zoneAt(this.position, this.options.triggers ?? [])?.id
    if (zoneId === this.insideZoneId) return
    this.insideZoneId = zoneId
    if (zoneId !== undefined) this.options.onTrigger?.(zoneId)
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

  private updatePet(): void {
    if (!this.petMesh || !this.petUv) return
    const { position, moving, direction } = this.follower
    const frame = moving && Math.floor(this.walkTime * 8) % 2 === 1 ? 1 : 0
    const uv = uvRect(frame, 2, 1)
    this.petUv.setXY(0, uv.u0, uv.v1)
    this.petUv.setXY(1, uv.u1, uv.v1)
    this.petUv.setXY(2, uv.u0, uv.v0)
    this.petUv.setXY(3, uv.u1, uv.v0)
    this.petUv.needsUpdate = true
    if (direction.x < 0) this.petMesh.scale.x = -1
    else if (direction.x > 0) this.petMesh.scale.x = 1
    this.petMesh.position.set(
      snapToPixel(position.x, this.pixelsPerUnit),
      snapToPixel(-position.y + SPRITE_LIFT, this.pixelsPerUnit),
      0.95,
    )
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
        this.blockers,
      )
      this.follower.record(this.position)
      this.follower.step()
    }
    this.updateTriggers()
    this.updateInteraction()
    this.facing = facingFrom(direction, this.facing)
    const moving = direction.x !== 0 || direction.y !== 0
    const stepsBefore = Math.floor(this.walkTime * STEPS_PER_SECOND)
    if (moving) this.walkTime += frameSeconds
    if (moving && Math.floor(this.walkTime * STEPS_PER_SECOND) !== stepsBefore) {
      this.options.onStep?.()
    }
    this.updateHeroFrame(moving)
    this.updatePet()

    const x = snapToPixel(this.position.x, this.pixelsPerUnit)
    const y = snapToPixel(-this.position.y + SPRITE_LIFT, this.pixelsPerUnit)
    this.hero.position.set(x, y, 1)
    const cameraX = clampCamera(this.position.x, this.halfWidth, this.map.width)
    const cameraY = clampCamera(this.position.y - SPRITE_LIFT, this.halfHeight, this.map.height)
    this.camera.position.set(
      snapToPixel(cameraX, this.pixelsPerUnit),
      snapToPixel(-cameraY, this.pixelsPerUnit),
      10,
    )
    this.renderer.render(this.scene, this.camera)
    this.frame = requestAnimationFrame(this.tick)
  }
}
