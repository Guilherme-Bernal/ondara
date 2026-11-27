import { createRng } from '@ondara/quantum'
import { describe, expect, it } from 'vitest'

import {
  bucketChance,
  bucketChances,
  bucketOf,
  chanceRight,
  degreesForHeads,
  dropWithChance,
  dropWithQubit,
  modeBucket,
  paths,
} from './plinko'

describe('plinko', () => {
  it('conta os caminhos até cada balde (triângulo de Pascal)', () => {
    expect([0, 1, 2, 3, 4].map((k) => paths(4, k))).toEqual([1, 4, 6, 4, 1])
    expect(paths(4, 9)).toBe(0)
  })

  it('as chances dos baldes somam 1 e o do meio é o mais provável com pinos justos', () => {
    for (const rows of [4, 6]) {
      const chances = bucketChances(rows, 0.5)
      expect(chances.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9)
      expect(chances.indexOf(Math.max(...chances))).toBe(modeBucket(rows))
    }
    expect(bucketChance(4, 2, 0.5)).toBeCloseTo(6 / 16, 9)
  })

  it('o balde é o número de passos para a direita', () => {
    expect(bucketOf([0, 1, 1, 0])).toBe(2)
    expect(bucketOf([])).toBe(0)
  })

  it('pinos justos dão uma pilha parecida com a chance calculada', () => {
    const random = createRng(4)
    const counts = [0, 0, 0, 0, 0]
    for (let i = 0; i < 4000; i++) {
      const bucket = bucketOf(dropWithChance(4, 0.5, random))
      counts[bucket] = (counts.at(bucket) ?? 0) + 1
    }
    expect((counts.at(2) ?? 0) / 4000).toBeGreaterThan(0.35)
    expect((counts.at(2) ?? 0) / 4000).toBeLessThan(0.4)
    expect((counts.at(0) ?? 0) / 4000).toBeLessThan(0.1)
  })

  it('o ângulo do qubit decide a chance de cada pino', () => {
    expect(chanceRight(0)).toBeCloseTo(0, 6)
    expect(chanceRight(180)).toBeCloseTo(1, 6)
    expect(chanceRight(60)).toBeCloseTo(0.25, 6)
    expect(degreesForHeads(0.75)).toBeCloseTo(60, 6)
    expect(degreesForHeads(0)).toBeCloseTo(180, 6)
    const random = createRng(9)
    for (let i = 0; i < 20; i++) {
      expect(bucketOf(dropWithQubit(4, 0, random))).toBe(0)
      expect(bucketOf(dropWithQubit(4, 180, random))).toBe(4)
    }
  })
})
