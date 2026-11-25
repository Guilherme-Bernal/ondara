import * as THREE from 'three'

import { TILE_SIZE } from './atlas'
import { SPRITE_COLUMNS, SPRITE_ROWS, type Facing } from './sprite-animation'
import { Tile } from './tile-map'

/**
 * Arte provisória gerada por código, só para o motor ter o que mostrar. Será
 * substituída por tilesets e sprites em PNG feitos no Tiled e em editor de pixel art.
 */

export const TILE_ATLAS_COLUMNS = 4
export const TILE_ATLAS_ROWS = 1

function random(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function createContext(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D indisponível')
  return context
}

function pixel(context: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  context.fillStyle = color
  context.fillRect(x, y, 1, 1)
}

function fill(context: CanvasRenderingContext2D, ox: number, color: string): void {
  context.fillStyle = color
  context.fillRect(ox, 0, TILE_SIZE, TILE_SIZE)
}

function speckle(
  context: CanvasRenderingContext2D,
  ox: number,
  rng: () => number,
  colors: readonly string[],
  amount: number,
): void {
  for (let i = 0; i < amount; i++) {
    const color = colors.at(Math.floor(rng() * colors.length)) ?? '#000'
    pixel(context, ox + Math.floor(rng() * TILE_SIZE), Math.floor(rng() * TILE_SIZE), color)
  }
}

function drawGrass(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  fill(context, ox, '#3f7a44')
  speckle(context, ox, rng, ['#356b3b', '#4c8d4f', '#2f5f36'], 40)
  for (let i = 0; i < 4; i++) {
    const x = ox + 1 + Math.floor(rng() * 13)
    const y = 2 + Math.floor(rng() * 12)
    pixel(context, x, y, '#6aae5e')
    pixel(context, x, y - 1, '#6aae5e')
  }
}

function drawPath(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  fill(context, ox, '#8a7655')
  speckle(context, ox, rng, ['#766445', '#9d8a67', '#6b5a3d'], 50)
}

function drawWater(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  fill(context, ox, '#2f5aa8')
  speckle(context, ox, rng, ['#2a4f98'], 20)
  for (const row of [3, 8, 13]) {
    for (let x = 1; x < TILE_SIZE - 1; x++) {
      if ((x + row) % 6 < 3) pixel(context, ox + x, row, '#5b8ad6')
    }
  }
}

function drawTree(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawGrass(context, ox, rng)
  context.fillStyle = '#5a3a22'
  context.fillRect(ox + 7, 10, 2, 5)
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const d = Math.hypot(x - 7.5, y - 5.5)
      if (d < 6.2) {
        const light = x - y < 4 && d > 2
        pixel(context, ox + x, y, d > 5 ? '#17472b' : light ? '#2f8a4c' : '#1f6a3a')
      }
    }
  }
}

/** Atlas de tiles na ordem dos ids de `Tile`. */
export function createTileTexture(): THREE.CanvasTexture {
  const context = createContext(TILE_SIZE * TILE_ATLAS_COLUMNS, TILE_SIZE * TILE_ATLAS_ROWS)
  const drawers = {
    [Tile.Grass]: drawGrass,
    [Tile.Tree]: drawTree,
    [Tile.Water]: drawWater,
    [Tile.Path]: drawPath,
  }
  for (const [id, draw] of Object.entries(drawers)) {
    draw(context, Number(id) * TILE_SIZE, random(1000 + Number(id)))
  }
  return pixelTexture(context.canvas)
}

const FACINGS: readonly Facing[] = ['down', 'up', 'left', 'right']

interface Palette {
  readonly skin: string
  readonly hair: string
  readonly tunic: string
  readonly scarf: string
  readonly lens: string
  readonly boots: string
}

const HERO_PALETTE: Palette = {
  skin: '#f0c9a0',
  hair: '#5a3a22',
  tunic: '#2d3a6b',
  scarf: '#c8372d',
  lens: '#5ee1ff',
  boots: '#2a1c12',
}

const NPC_PALETTE: Palette = {
  skin: '#e8c2a0',
  hair: '#d8d8e0',
  tunic: '#e8e8f0',
  scarf: '#7c5cff',
  lens: '#e0c050',
  boots: '#3a3a48',
}

function drawHero(
  context: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  facing: Facing,
  frame: number,
  { skin, hair, tunic, scarf, lens, boots }: Palette = HERO_PALETTE,
): void {
  const p = (x: number, y: number, color: string): void => {
    pixel(context, ox + x, oy + y, color)
  }
  const rect = (x: number, y: number, w: number, h: number, color: string): void => {
    context.fillStyle = color
    context.fillRect(ox + x, oy + y, w, h)
  }

  // Pernas e botas: os quadros 1 e 2 alternam o pé que avança.
  const left = frame === 1 ? -1 : 0
  const right = frame === 2 ? -1 : 0
  rect(5, 12 + left, 2, 3 - left, boots)
  rect(9, 12 + right, 2, 3 - right, boots)

  // Corpo.
  rect(4, 8, 8, 4, tunic)
  rect(4, 7, 8, 1, scarf)
  if (facing === 'up') rect(3, 8, 2, 3, scarf)
  if (facing === 'left') rect(10, 8, 2, 3, scarf)
  if (facing === 'right') rect(4, 8, 2, 3, scarf)

  // Cabeça.
  rect(4, 1, 8, 6, facing === 'up' ? hair : skin)
  rect(4, 1, 8, 2, hair)
  if (facing === 'down') {
    rect(4, 3, 8, 1, lens)
    p(5, 5, '#222')
    p(10, 5, '#222')
  } else if (facing === 'left') {
    rect(4, 3, 3, 1, lens)
    p(5, 5, '#222')
    rect(9, 3, 3, 4, hair)
  } else if (facing === 'right') {
    rect(9, 3, 3, 1, lens)
    p(10, 5, '#222')
    rect(4, 3, 3, 4, hair)
  } else {
    rect(4, 3, 8, 1, lens)
  }
}

/** Folha de sprites do herói: linhas por direção, colunas por quadro de animação. */
export function createHeroTexture(): THREE.CanvasTexture {
  const context = createContext(TILE_SIZE * SPRITE_COLUMNS, TILE_SIZE * SPRITE_ROWS)
  FACINGS.forEach((facing, row) => {
    for (let frame = 0; frame < SPRITE_COLUMNS; frame++) {
      drawHero(context, frame * TILE_SIZE, row * TILE_SIZE, facing, frame)
    }
  })
  return pixelTexture(context.canvas)
}

/** Textura de um NPC parado, olhando para baixo. */
export function createNpcTexture(): THREE.CanvasTexture {
  const context = createContext(TILE_SIZE, TILE_SIZE)
  drawHero(context, 0, 0, 'down', 0, NPC_PALETTE)
  return pixelTexture(context.canvas)
}

function pixelTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}
