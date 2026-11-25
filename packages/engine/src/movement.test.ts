import { describe, expect, it } from 'vitest'

import { FixedStep } from './fixed-step'
import { directionFromKeys } from './input'
import { move } from './movement'
import { Tile, type TileMap } from './tile-map'

const G = Tile.Grass
const T = Tile.Tree

// 4x3, com uma árvore em (2, 1)
const map: TileMap = {
  width: 4,
  height: 3,
  tiles: [G, G, G, G, G, G, T, G, G, G, G, G],
}

describe('move', () => {
  it('anda livremente na grama', () => {
    const next = move(map, { x: 1.5, y: 1.5 }, { x: 0, y: -1 }, 1, 0.2)
    expect(next.y).toBeCloseTo(1.3)
    expect(next.x).toBe(1.5)
  })

  it('para diante de uma árvore', () => {
    const next = move(map, { x: 1.65, y: 1.5 }, { x: 1, y: 0 }, 10, 1)
    expect(next.x).toBe(1.65)
  })

  it('desliza na parede em vez de travar', () => {
    const next = move(map, { x: 1.65, y: 1.5 }, { x: 1, y: 1 }, 1, 0.1)
    expect(next.x).toBe(1.65)
    expect(next.y).toBeGreaterThan(1.5)
  })

  it('não sai do mapa', () => {
    const next = move(map, { x: 0.5, y: 0.5 }, { x: -1, y: -1 }, 10, 1)
    expect(next).toEqual({ x: 0.5, y: 0.5 })
  })
})

describe('directionFromKeys', () => {
  it('mapeia setas e WASD', () => {
    expect(directionFromKeys(new Set(['ArrowLeft']))).toEqual({ x: -1, y: 0 })
    expect(directionFromKeys(new Set(['KeyS']))).toEqual({ x: 0, y: 1 })
  })

  it('normaliza a diagonal', () => {
    const d = directionFromKeys(new Set(['KeyD', 'KeyW']))
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1)
  })

  it('teclas opostas se anulam', () => {
    expect(directionFromKeys(new Set(['KeyA', 'KeyD']))).toEqual({ x: 0, y: 0 })
  })
})

describe('FixedStep', () => {
  it('acumula o tempo entre quadros', () => {
    const stepper = new FixedStep(0.1)
    expect(stepper.advance(0.05)).toBe(0)
    expect(stepper.advance(0.06)).toBe(1)
  })

  it('limita os passos quando o quadro demora demais', () => {
    expect(new FixedStep(0.01, 3).advance(10)).toBe(3)
  })
})
