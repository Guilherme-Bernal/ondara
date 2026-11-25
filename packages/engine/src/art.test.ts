import { describe, expect, it } from 'vitest'

import { TILE_SIZE, uvRect } from './atlas'
import { facingFrom, walkFrame } from './sprite-animation'
import { clampCamera, integerZoom, snapToPixel } from './view'

describe('uvRect', () => {
  it('cobre a célula certa do atlas, de cima para baixo', () => {
    const uv = uvRect(1, 4, 2)
    expect(uv.u0).toBeCloseTo(0.25, 2)
    expect(uv.u1).toBeCloseTo(0.5, 2)
    expect(uv.v1).toBeCloseTo(1, 2)
    expect(uv.v0).toBeCloseTo(0.5, 2)
  })

  it('usa a segunda linha para índices maiores que as colunas', () => {
    const uv = uvRect(4, 4, 2)
    expect(uv.u0).toBeCloseTo(0, 2)
    expect(uv.v1).toBeCloseTo(0.5, 2)
    expect(uv.v0).toBeCloseTo(0, 2)
  })
})

describe('facingFrom', () => {
  it('escolhe o eixo dominante', () => {
    expect(facingFrom({ x: 1, y: 0.2 }, 'down')).toBe('right')
    expect(facingFrom({ x: -0.1, y: -1 }, 'down')).toBe('up')
  })

  it('mantém a direção quando parado', () => {
    expect(facingFrom({ x: 0, y: 0 }, 'left')).toBe('left')
  })
})

describe('walkFrame', () => {
  it('fica no quadro parado sem movimento', () => {
    expect(walkFrame(5, false)).toBe(0)
  })

  it('percorre o ciclo de passos', () => {
    const frames = [0, 0.13, 0.26, 0.39].map((t) => walkFrame(t, true))
    expect(frames).toEqual([1, 0, 2, 0])
  })
})

describe('view', () => {
  it('escolhe um zoom inteiro de pelo menos 1', () => {
    expect(integerZoom(1080, TILE_SIZE, 12)).toBe(6)
    expect(integerZoom(100, TILE_SIZE, 12)).toBe(1)
  })

  it('alinha à grade de pixels', () => {
    expect(snapToPixel(1.04, 16)).toBeCloseTo(1.0625)
  })

  it('trava a câmera dentro do mapa', () => {
    expect(clampCamera(1, 5, 40)).toBe(5)
    expect(clampCamera(39, 5, 40)).toBe(35)
    expect(clampCamera(20, 5, 40)).toBe(20)
  })

  it('centraliza mapas menores que a tela', () => {
    expect(clampCamera(1, 8, 10)).toBe(5)
  })
})
