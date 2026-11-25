import * as THREE from 'three'

import { TILE_SIZE } from './atlas'
import { SPRITE_COLUMNS, SPRITE_ROWS, type Facing } from './sprite-animation'
import { Tile } from './tile-map'

/**
 * Arte provisória gerada por código, só para o motor ter o que mostrar. Será
 * substituída por tilesets e sprites em PNG feitos no Tiled e em editor de pixel art.
 */

export const TILE_ATLAS_COLUMNS = 4
export const TILE_ATLAS_ROWS = 7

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

function drawFloor(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  fill(context, ox, '#8a5a3a')
  speckle(context, ox, rng, ['#7c4f31', '#965f3e'], 24)
  context.fillStyle = '#6e4528'
  for (const y of [3, 7, 11, 15]) context.fillRect(ox, y, TILE_SIZE, 1)
  context.fillRect(ox + 5, 0, 1, 3)
  context.fillRect(ox + 11, 4, 1, 3)
  context.fillRect(ox + 3, 8, 1, 3)
  context.fillRect(ox + 9, 12, 1, 3)
}

function drawWall(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  fill(context, ox, '#4a4a58')
  speckle(context, ox, rng, ['#42424f', '#52525f'], 20)
  context.fillStyle = '#33333f'
  for (const y of [0, 5, 10, 15]) context.fillRect(ox, y, TILE_SIZE, 1)
  for (const [x, y] of [
    [4, 1],
    [12, 1],
    [8, 6],
    [0, 6],
    [4, 11],
    [12, 11],
  ] as const) {
    context.fillRect(ox + x, y, 1, 4)
  }
}

function drawBookshelf(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  fill(context, ox, '#5a3a22')
  context.fillStyle = '#3d2615'
  for (const y of [0, 5, 10, 15]) context.fillRect(ox, y, TILE_SIZE, 1)
  const colors = ['#c8372d', '#2d6bc8', '#c8a02d', '#3f9a5a', '#8a4bc8']
  for (const top of [1, 6, 11]) {
    for (let x = 1; x < TILE_SIZE - 1; x += 2) {
      const color = colors.at(Math.floor(rng() * colors.length)) ?? '#fff'
      const height = 3 + Math.floor(rng() * 2)
      context.fillStyle = color
      context.fillRect(ox + x, top + (4 - height), 2, height)
    }
  }
}

function drawRug(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  fill(context, ox, '#6a3d8f')
  speckle(context, ox, rng, ['#5f3582', '#74459a'], 20)
  context.fillStyle = '#c8a0e8'
  context.fillRect(ox + 2, 2, 12, 1)
  context.fillRect(ox + 2, 13, 12, 1)
  context.fillRect(ox + 2, 2, 1, 12)
  context.fillRect(ox + 13, 2, 1, 12)
  pixel(context, ox + 8, 8, '#e8d0f8')
}

function drawRoof(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  fill(context, ox, '#8a3b2e')
  speckle(context, ox, rng, ['#7c3328', '#98443a'], 20)
  context.fillStyle = '#6b2b20'
  for (const y of [3, 7, 11, 15]) context.fillRect(ox, y, TILE_SIZE, 1)
  for (const [x, y] of [
    [4, 0],
    [12, 0],
    [8, 4],
    [0, 4],
    [4, 8],
    [12, 8],
    [8, 12],
    [0, 12],
  ] as const) {
    context.fillRect(ox + x, y, 1, 3)
  }
}

function drawHouseWall(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  fill(context, ox, '#d8c9a8')
  speckle(context, ox, rng, ['#cfc09e', '#e0d2b2'], 16)
  context.fillStyle = '#a89878'
  context.fillRect(ox, 0, 1, TILE_SIZE)
  context.fillRect(ox + 15, 0, 1, TILE_SIZE)
  context.fillRect(ox, 15, TILE_SIZE, 1)
}

function drawDoor(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawHouseWall(context, ox, rng)
  context.fillStyle = '#5a3a22'
  context.fillRect(ox + 3, 2, 10, 14)
  context.fillStyle = '#3d2615'
  context.fillRect(ox + 3, 2, 10, 1)
  context.fillRect(ox + 8, 3, 1, 13)
  pixel(context, ox + 10, 9, '#e0c050')
}

function drawBed(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawFloor(context, ox, rng)
  context.fillStyle = '#5a3a22'
  context.fillRect(ox + 1, 1, 14, 14)
  context.fillStyle = '#3d2615'
  context.fillRect(ox + 1, 14, 14, 1)
  context.fillStyle = '#f0ece0'
  context.fillRect(ox + 3, 2, 10, 4)
  context.fillStyle = '#2d5aa8'
  context.fillRect(ox + 2, 7, 12, 7)
  context.fillStyle = '#5b8ad6'
  context.fillRect(ox + 2, 7, 12, 1)
}

function drawDesk(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawFloor(context, ox, rng)
  context.fillStyle = '#6b4528'
  context.fillRect(ox + 1, 3, 14, 10)
  context.fillStyle = '#4a2f1a'
  context.fillRect(ox + 1, 12, 14, 1)
  context.fillStyle = '#f0ece0'
  context.fillRect(ox + 3, 5, 5, 4)
  context.fillRect(ox + 5, 6, 5, 4)
  context.fillStyle = '#8a8a96'
  for (const y of [7, 8]) context.fillRect(ox + 6, y, 3, 1)
  pixel(context, ox + 12, 5, '#e0c050')
  pixel(context, ox + 12, 6, '#e0c050')
  pixel(context, ox + 12, 7, '#c8372d')
}

function drawBoard(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawWall(context, ox, rng)
  context.fillStyle = '#6b4528'
  context.fillRect(ox, 1, TILE_SIZE, 14)
  context.fillStyle = '#1d3a30'
  context.fillRect(ox, 2, TILE_SIZE, 11)
  context.fillStyle = '#e8e8f0'
  for (let x = 1; x < TILE_SIZE - 1; x++) {
    pixel(context, ox + x, 7 + Math.round(2.5 * Math.sin(x * 0.9)), '#e8e8f0')
  }
  pixel(context, ox + 3, 11, '#e8e8f0')
  pixel(context, ox + 4, 11, '#e8e8f0')
  pixel(context, ox + 11, 4, '#e8e8f0')
  pixel(context, ox + 12, 4, '#e8e8f0')
}

function drawBox(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawFloor(context, ox, rng)
  context.fillStyle = '#4a3a5a'
  context.fillRect(ox + 2, 4, 12, 10)
  context.fillStyle = '#33283f'
  context.fillRect(ox + 2, 4, 12, 2)
  context.fillRect(ox + 2, 13, 12, 1)
  context.fillRect(ox + 7, 6, 2, 7)
  context.fillStyle = '#7c5cff'
  for (const [x, y] of [
    [4, 8],
    [11, 10],
    [5, 11],
    [12, 7],
  ] as const) {
    pixel(context, ox + x, y, '#c8a0e8')
  }
  pixel(context, ox + 8, 2, '#c8a0e8')
  pixel(context, ox + 5, 1, '#7c5cff')
  pixel(context, ox + 11, 2, '#7c5cff')
}

function drawMachine(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawFloor(context, ox, rng)
  context.fillStyle = '#6a7080'
  context.fillRect(ox + 1, 2, 14, 12)
  context.fillStyle = '#4a5060'
  context.fillRect(ox + 1, 13, 14, 1)
  context.fillRect(ox + 1, 2, 14, 1)
  context.fillStyle = '#2a2f3a'
  context.fillRect(ox + 3, 4, 6, 5)
  context.fillStyle = '#e0c050'
  context.fillRect(ox + 4, 5, 1, 3)
  context.fillRect(ox + 6, 6, 2, 1)
  pixel(context, ox + 11, 4, '#3f9a5a')
  pixel(context, ox + 13, 4, '#c8372d')
  context.fillStyle = '#2a2f3a'
  context.fillRect(ox + 11, 7, 3, 5)
  context.fillStyle = '#c8372d'
  context.fillRect(ox + 12, 6, 1, 3)
}

function drawFlower(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawGrass(context, ox, rng)
  const colors = ['#e86aa8', '#f0d050', '#f0f0f0', '#a070e8']
  for (let i = 0; i < 5; i++) {
    const x = ox + 2 + Math.floor(rng() * 11)
    const y = 2 + Math.floor(rng() * 11)
    pixel(context, x, y, colors.at(i % colors.length) ?? '#fff')
    pixel(context, x, y + 1, '#2f6a36')
  }
}

function drawFence(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawGrass(context, ox, rng)
  context.fillStyle = '#8a6038'
  context.fillRect(ox, 5, TILE_SIZE, 2)
  context.fillRect(ox, 10, TILE_SIZE, 2)
  context.fillStyle = '#6b4528'
  context.fillRect(ox + 1, 3, 2, 12)
  context.fillRect(ox + 13, 3, 2, 12)
}

function drawSand(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  fill(context, ox, '#d8c08a')
  speckle(context, ox, rng, ['#cdb27a', '#e4cf9c', '#b89c62'], 36)
}

function drawDock(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawWater(context, ox, rng)
  context.fillStyle = '#8a6038'
  context.fillRect(ox, 1, TILE_SIZE, 14)
  context.fillStyle = '#5e4026'
  for (const y of [1, 5, 9, 13]) context.fillRect(ox, y, TILE_SIZE, 1)
  for (const [x, y] of [
    [3, 3],
    [11, 7],
    [5, 11],
  ] as const) {
    pixel(context, ox + x, y, '#3d2615')
  }
}

function drawSign(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawGrass(context, ox, rng)
  context.fillStyle = '#5a3a22'
  context.fillRect(ox + 7, 9, 2, 6)
  context.fillStyle = '#c8a46a'
  context.fillRect(ox + 2, 2, 12, 8)
  context.fillStyle = '#7a5a30'
  context.fillRect(ox + 2, 9, 12, 1)
  context.fillStyle = '#4a2f1a'
  for (const y of [4, 6]) context.fillRect(ox + 4, y, 8, 1)
}

function drawWell(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawGrass(context, ox, rng)
  context.fillStyle = '#8a8a96'
  context.fillRect(ox + 2, 7, 12, 8)
  context.fillStyle = '#6a6a76'
  context.fillRect(ox + 2, 14, 12, 1)
  context.fillStyle = '#1d3a6b'
  context.fillRect(ox + 4, 8, 8, 4)
  context.fillStyle = '#5a3a22'
  context.fillRect(ox + 2, 1, 1, 7)
  context.fillRect(ox + 13, 1, 1, 7)
  context.fillStyle = '#8a3b2e'
  context.fillRect(ox + 1, 0, 14, 3)
}

function drawBush(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawGrass(context, ox, rng)
  for (let y = 4; y < 15; y++) {
    for (let x = 1; x < 15; x++) {
      const d = Math.hypot(x - 7.5, (y - 9.5) * 1.3)
      if (d < 6.2) pixel(context, ox + x, y, d > 5 ? '#17472b' : '#2f8a4c')
    }
  }
  for (const [x, y] of [
    [5, 8],
    [10, 10],
    [7, 12],
  ] as const) {
    pixel(context, ox + x, y, '#c8372d')
  }
}

function drawLamp(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawGrass(context, ox, rng)
  context.fillStyle = '#2a2f3a'
  context.fillRect(ox + 7, 6, 2, 9)
  context.fillRect(ox + 5, 14, 6, 1)
  context.fillStyle = '#e0c050'
  context.fillRect(ox + 5, 1, 6, 5)
  context.fillStyle = '#fff0a0'
  context.fillRect(ox + 6, 2, 4, 3)
  context.fillStyle = '#2a2f3a'
  context.fillRect(ox + 5, 0, 6, 1)
}

function drawSoil(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  fill(context, ox, '#6b4426')
  speckle(context, ox, rng, ['#5a3a22', '#7a5030', '#4a2f1a'], 30)
  context.fillStyle = '#4f3320'
  for (const y of [3, 8, 13]) context.fillRect(ox, y, TILE_SIZE, 1)
}

function drawCrop(context: CanvasRenderingContext2D, ox: number, rng: () => number): void {
  drawSoil(context, ox, rng)
  context.fillStyle = '#8a6a3a'
  context.fillRect(ox + 7, 1, 1, 14)
  context.fillStyle = '#2f7a3a'
  context.fillRect(ox + 3, 4, 10, 8)
  context.fillStyle = '#3f9a4a'
  for (const [x, y] of [
    [4, 5],
    [8, 4],
    [11, 7],
    [5, 9],
  ] as const) {
    context.fillRect(ox + x, y, 2, 2)
  }
  for (const [x, y] of [
    [4, 8],
    [9, 6],
    [7, 10],
    [11, 10],
  ] as const) {
    context.fillStyle = '#d6382b'
    context.fillRect(ox + x, y, 2, 2)
    pixel(context, ox + x, y, '#ff7a6a')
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
    [Tile.Floor]: drawFloor,
    [Tile.Wall]: drawWall,
    [Tile.Bookshelf]: drawBookshelf,
    [Tile.Rug]: drawRug,
    [Tile.Roof]: drawRoof,
    [Tile.HouseWall]: drawHouseWall,
    [Tile.Door]: drawDoor,
    [Tile.Bed]: drawBed,
    [Tile.Desk]: drawDesk,
    [Tile.Board]: drawBoard,
    [Tile.Box]: drawBox,
    [Tile.Machine]: drawMachine,
    [Tile.Flower]: drawFlower,
    [Tile.Fence]: drawFence,
    [Tile.Sand]: drawSand,
    [Tile.Dock]: drawDock,
    [Tile.Sign]: drawSign,
    [Tile.Well]: drawWell,
    [Tile.Bush]: drawBush,
    [Tile.Lamp]: drawLamp,
    [Tile.Crop]: drawCrop,
    [Tile.Soil]: drawSoil,
  }
  for (const [key, draw] of Object.entries(drawers)) {
    const id = Number(key)
    const column = id % TILE_ATLAS_COLUMNS
    const row = Math.floor(id / TILE_ATLAS_COLUMNS)
    const cell = createContext(TILE_SIZE, TILE_SIZE)
    draw(cell, 0, random(1000 + id))
    context.drawImage(cell.canvas, column * TILE_SIZE, row * TILE_SIZE)
  }
  return pixelTexture(context.canvas)
}

/** Textura do Ket (gato) em duas poses de caminhada lado a lado, olhando para a direita. */
export function createPetTexture(): THREE.CanvasTexture {
  const context = createContext(TILE_SIZE * 2, TILE_SIZE)
  for (const [frame, legShift] of [
    [0, 0],
    [1, 2],
  ] as const) {
    const ox = frame * TILE_SIZE
    const fur = '#cdbfff'
    const dark = '#6a4fd8'
    context.fillStyle = dark
    // cauda
    context.fillRect(ox + 1, 6, 2, 1)
    context.fillRect(ox + 1, 4, 1, 3)
    // corpo
    context.fillRect(ox + 2, 7, 9, 5)
    context.fillStyle = fur
    context.fillRect(ox + 3, 8, 7, 3)
    // pernas
    context.fillStyle = dark
    context.fillRect(ox + 3 + legShift, 12, 2, 2)
    context.fillRect(ox + 9 - legShift, 12, 2, 2)
    // cabeça e orelhas
    context.fillRect(ox + 10, 4, 5, 5)
    context.fillRect(ox + 10, 3, 1, 1)
    context.fillRect(ox + 14, 3, 1, 1)
    context.fillStyle = fur
    context.fillRect(ox + 11, 5, 3, 3)
    pixel(context, ox + 13, 6, '#5ee1ff')
    pixel(context, ox + 12, 7, '#ff9ec7')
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

const SHANNON_PALETTE: Palette = {
  skin: '#e8c2a0',
  hair: '#2a2a30',
  tunic: '#3b6b5a',
  scarf: '#e0c050',
  lens: '#dcdcdc',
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

const MARE_PALETTE: Palette = {
  skin: '#c89870',
  hair: '#d8d8d0',
  tunic: '#c8a02d',
  scarf: '#5b8ad6',
  lens: '#c89870',
  boots: '#3a4a2a',
}

const FASE_PALETTE: Palette = {
  skin: '#e8c2a0',
  hair: '#8a4a3a',
  tunic: '#3f9a5a',
  scarf: '#e8e8f0',
  lens: '#e8c2a0',
  boots: '#5a3a22',
}

const BIT_PALETTE: Palette = {
  skin: '#f0c9a0',
  hair: '#2a1c12',
  tunic: '#e07a30',
  scarf: '#7c5cff',
  lens: '#f0c9a0',
  boots: '#2a1c12',
}

const ERDOS_PALETTE: Palette = {
  skin: '#e8c2a0',
  hair: '#d0d0d8',
  tunic: '#55606e',
  scarf: '#c8c8d0',
  lens: '#e8c2a0',
  boots: '#2a2a32',
}

const BACKUS_PALETTE: Palette = {
  skin: '#ecc8a8',
  hair: '#3a2a22',
  tunic: '#e8e8e0',
  scarf: '#2f6fb0',
  lens: '#2a2a32',
  boots: '#3a3a48',
}

const NPC_PALETTES: ReadonlyMap<string, Palette> = new Map([
  ['schrodinger', NPC_PALETTE],
  ['shannon', SHANNON_PALETTE],
  ['mare', MARE_PALETTE],
  ['fase', FASE_PALETTE],
  ['bit', BIT_PALETTE],
  ['erdos', ERDOS_PALETTE],
  ['backus', BACKUS_PALETTE],
])

/** Textura de um NPC parado, olhando para baixo. `look` escolhe a aparência. */
export function createNpcTexture(look?: string): THREE.CanvasTexture {
  const context = createContext(TILE_SIZE, TILE_SIZE)
  drawHero(context, 0, 0, 'down', 0, NPC_PALETTES.get(look ?? '') ?? NPC_PALETTE)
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
