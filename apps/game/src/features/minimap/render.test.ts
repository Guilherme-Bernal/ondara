import { Tile } from '@ondara/engine'
import { describe, expect, it } from 'vitest'

import { minimapScale, TILE_COLORS } from './render'

describe('minimapa', () => {
  it('tem uma cor para cada tipo de tile', () => {
    expect(TILE_COLORS).toHaveLength(Object.keys(Tile).length)
  })

  it('escolhe uma escala que cabe na caixa', () => {
    const vale = { width: 40, height: 30, tiles: [] }
    const sala = { width: 12, height: 10, tiles: [] }
    expect(minimapScale(vale, 168, 126)).toBe(4)
    expect(40 * minimapScale(vale, 168, 126)).toBeLessThanOrEqual(168)
    expect(minimapScale(sala, 168, 126)).toBe(8)
  })
})
