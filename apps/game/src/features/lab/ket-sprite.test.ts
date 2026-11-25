import { describe, expect, it } from 'vitest'

import { AWAKE, ASLEEP, SPRITE_HEIGHT, SPRITE_ROWS, SPRITE_WIDTH } from './ket-sprite'

describe('sprite do Ket', () => {
  it('tem todas as linhas com 7 colunas e a altura combinada', () => {
    for (const rows of Object.values(SPRITE_ROWS)) {
      expect(rows).toHaveLength(SPRITE_HEIGHT)
      for (const row of rows) expect(row).toHaveLength(SPRITE_WIDTH / 2)
    }
  })

  it('desenha algo e cabe no quadro', () => {
    for (const pixels of [AWAKE, ASLEEP]) {
      expect(pixels.length).toBeGreaterThan(20)
      for (const pixel of pixels) {
        expect(pixel.x).toBeLessThan(SPRITE_WIDTH)
        expect(pixel.y).toBeLessThan(SPRITE_HEIGHT)
      }
    }
  })
})
