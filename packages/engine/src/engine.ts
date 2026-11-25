import * as THREE from 'three'

import { FixedStep } from './fixed-step'
import { KeyboardInput } from './input'
import { move, type Vec2 } from './movement'
import { Tile, type TileId, type TileMap } from './tile-map'

const TILE_COLORS: Record<TileId, number> = {
  [Tile.Grass]: 0x2f5d3a,
  [Tile.Tree]: 0x143d2a,
  [Tile.Water]: 0x2b4c8c,
  [Tile.Path]: 0x7a6a4f,
}

/** Quantos tiles cabem na altura da tela. */
const VIEW_TILES_HEIGHT = 12
const PLAYER_SPEED = 4
const FIXED_STEP = 1 / 60

export interface EngineOptions {
  readonly canvas: HTMLCanvasElement
  readonly map: TileMap
  readonly spawn: Vec2
}

/** Motor 2D top-down: câmera ortográfica, mapa em tiles e um personagem controlável. */
export class Engine {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera: THREE.OrthographicCamera
  private readonly player: THREE.Mesh
  private readonly disposables: { dispose(): void }[] = []
  private readonly input = new KeyboardInput()
  private readonly stepper = new FixedStep(FIXED_STEP)
  private readonly map: TileMap
  private position: Vec2
  private lastTime = 0
  private frame = 0
  private readonly resizeObserver: ResizeObserver

  constructor(private readonly options: EngineOptions) {
    this.map = options.map
    this.position = options.spawn

    this.renderer = new THREE.WebGLRenderer({ canvas: options.canvas, antialias: false })
    this.renderer.setClearColor(0x0b0a1a)
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
    this.camera.position.z = 10

    this.buildMap()
    const playerGeometry = new THREE.PlaneGeometry(0.6, 0.6)
    const playerMaterial = new THREE.MeshBasicMaterial({ color: 0xd9483b })
    this.disposables.push(playerGeometry, playerMaterial)
    this.player = new THREE.Mesh(playerGeometry, playerMaterial)
    this.player.position.z = 1
    this.scene.add(this.player)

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

  dispose(): void {
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.input.dispose()
    for (const resource of this.disposables) resource.dispose()
    this.renderer.dispose()
  }

  private buildMap(): void {
    const geometry = new THREE.PlaneGeometry(1, 1)
    this.disposables.push(geometry)
    const materials = new Map<TileId, THREE.MeshBasicMaterial>()
    this.map.tiles.forEach((id, index) => {
      let material = materials.get(id)
      if (!material) {
        material = new THREE.MeshBasicMaterial({ color: TILE_COLORS[id] })
        materials.set(id, material)
        this.disposables.push(material)
      }
      const tile = new THREE.Mesh(geometry, material)
      tile.position.set(
        (index % this.map.width) + 0.5,
        -(Math.floor(index / this.map.width) + 0.5),
        0,
      )
      this.scene.add(tile)
    })
  }

  private resize(): void {
    const { clientWidth, clientHeight } = this.options.canvas
    if (clientWidth === 0 || clientHeight === 0) return
    this.renderer.setPixelRatio(window.devicePixelRatio)
    this.renderer.setSize(clientWidth, clientHeight, false)
    const aspect = clientWidth / clientHeight
    const halfHeight = VIEW_TILES_HEIGHT / 2
    this.camera.left = -halfHeight * aspect
    this.camera.right = halfHeight * aspect
    this.camera.top = halfHeight
    this.camera.bottom = -halfHeight
    this.camera.updateProjectionMatrix()
  }

  private readonly tick = (now: number): void => {
    const frameSeconds = Math.min((now - this.lastTime) / 1000, 0.25)
    this.lastTime = now
    const steps = this.stepper.advance(frameSeconds)
    for (let i = 0; i < steps; i++) {
      this.position = move(
        this.map,
        this.position,
        this.input.direction(),
        PLAYER_SPEED,
        FIXED_STEP,
      )
    }
    this.player.position.set(this.position.x, -this.position.y, 1)
    this.camera.position.set(this.position.x, -this.position.y, 10)
    this.renderer.render(this.scene, this.camera)
    this.frame = requestAnimationFrame(this.tick)
  }
}
