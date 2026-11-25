import { createRng } from '@ondara/quantum'
import { describe, expect, it } from 'vitest'

import { chanceOfHeads, countHeads, flipFair, flipQuantum } from './coin'
import { LEVELS, QUBIT_TARGETS, RANGES } from './levels'

describe('moeda', () => {
  it('uma moeda comum dá cara e coroa em quantidades parecidas', () => {
    const heads = countHeads(10000, createRng(3))
    expect(heads).toBeGreaterThan(4800)
    expect(heads).toBeLessThan(5200)
  })

  it('é determinística para a mesma semente', () => {
    expect(flipFair(createRng(5))).toBe(flipFair(createRng(5)))
  })

  it('o ângulo do qubit controla a chance de cara', () => {
    expect(chanceOfHeads(0)).toBeCloseTo(1, 6)
    expect(chanceOfHeads(60)).toBeCloseTo(0.75, 6)
    expect(chanceOfHeads(90)).toBeCloseTo(0.5, 6)
    expect(chanceOfHeads(180)).toBeCloseTo(0, 6)
  })

  it('em 180° a moeda quântica dá sempre coroa e em 0° sempre cara', () => {
    for (let seed = 1; seed <= 20; seed++) {
      expect(flipQuantum(180, createRng(seed))).toBe('coroa')
      expect(flipQuantum(0, createRng(seed))).toBe('cara')
    }
  })

  it('os alvos da moeda quântica batem com os ângulos', () => {
    for (const { chance, degrees } of QUBIT_TARGETS) {
      expect(chanceOfHeads(degrees) * 100).toBeCloseTo(chance, 6)
    }
  })

  it('as etapas têm ids únicos e o intervalo certo contém 50%', () => {
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length)
    expect(
      RANGES.filter((r) => r.min <= 50 && r.max >= 50 && r.min < 50 && r.max > 50),
    ).toHaveLength(1)
  })
})
