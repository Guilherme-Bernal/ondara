import { describe, expect, it } from 'vitest'

import { cards } from '../journal/cards'
import { FINAL_CARD, GATES, LEVELS, run, TEXTS } from './levels'

describe('fases do laboratório', () => {
  it('começam sem cumprir o objetivo', () => {
    for (const level of LEVELS) {
      expect(level.goal(run([])), level.id).toBe(false)
    }
  })

  it('têm solução usando só as portas oferecidas', () => {
    for (const level of LEVELS) {
      expect(
        level.solution.every((name) => level.gates.includes(name)),
        level.id,
      ).toBe(true)
      expect(level.goal(run(level.solution)), level.id).toBe(true)
    }
  })

  it('a fase das ondas não se resolve só com H e Z em poucos passos simples', () => {
    const ondas = LEVELS.find((level) => level.id === 'ondas')
    expect(ondas?.goal(run(['H', 'Z']))).toBe(false)
    expect(ondas?.goal(run(['Z']))).toBe(false)
    expect(ondas?.goal(run(['H', 'H']))).toBe(false)
  })

  it('têm texto e as cartas citadas existem', () => {
    for (const level of LEVELS) {
      expect(TEXTS[level.id], level.id).toBeDefined()
      if (level.card !== undefined) expect(cards.has(level.card), level.card).toBe(true)
      for (const name of level.gates) expect(GATES[name]).toBeDefined()
    }
    expect(cards.has(FINAL_CARD)).toBe(true)
  })
})
