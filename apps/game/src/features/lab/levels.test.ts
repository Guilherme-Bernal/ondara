import { blochLength, blochVector, QuantumState } from '@ondara/quantum'
import { describe, expect, it } from 'vitest'

import { cards } from '../journal/cards'
import { FINAL_CARD, fidelity, GATES, goalMet, LEVELS, run, TEXTS, type Step } from './levels'

const step = (gate: Step['gate'], target: 0 | 1 = 0): Step => ({ gate, target })

describe('fases do laboratório', () => {
  it('começam sem cumprir o objetivo', () => {
    for (const level of LEVELS) expect(goalMet(level, []), level.id).toBe(false)
  })

  it('têm solução usando só as portas oferecidas, dentro do limite de passos', () => {
    for (const level of LEVELS) {
      expect(
        level.solution.every((s) => level.gates.includes(s.gate)),
        level.id,
      ).toBe(true)
      expect(level.solution.length, level.id).toBeLessThanOrEqual(level.maxSteps)
      expect(goalMet(level, level.solution), level.id).toBe(true)
    }
  })

  it('a fase das ondas não se resolve só com H e Z em poucos passos simples', () => {
    const ondas = LEVELS.find((level) => level.id === 'ondas')
    if (!ondas) throw new Error('fase ausente')
    expect(goalMet(ondas, [step('H'), step('Z')])).toBe(false)
    expect(goalMet(ondas, [step('Z')])).toBe(false)
    expect(goalMet(ondas, [step('H'), step('H')])).toBe(false)
  })

  it('a fase "mire" exige somar 90° e 45° de fase, e outras combinações não servem', () => {
    const mire = LEVELS.find((level) => level.id === 'mire')
    if (!mire) throw new Error('fase ausente')
    expect(goalMet(mire, [step('H'), step('S'), step('T')])).toBe(true)
    expect(goalMet(mire, [step('H'), step('T'), step('S')])).toBe(true)
    expect(goalMet(mire, [step('H'), step('S')])).toBe(false)
    expect(goalMet(mire, [step('H'), step('T')])).toBe(false)
    expect(goalMet(mire, [step('H'), step('Z')])).toBe(false)
  })

  it('a CNOT só inverte o alvo quando o controle é 1, nos dois sentidos', () => {
    expect(run([step('CNOT', 1)], 2).probability(0)).toBeCloseTo(1, 9)
    expect(run([step('X', 0), step('CNOT', 1)], 2).probability(3)).toBeCloseTo(1, 9)
    expect(run([step('X', 1), step('CNOT', 0)], 2).probability(3)).toBeCloseTo(1, 9)
    expect(run([step('X', 1), step('CNOT', 1)], 2).probability(2)).toBeCloseTo(1, 9)
  })

  it('o estado de Bell deixa as setas dos dois qubits no centro', () => {
    const bell = run([step('H', 0), step('CNOT', 1)], 2)
    expect(blochLength(blochVector(bell, 0))).toBeCloseTo(0, 9)
    expect(bell.probability(0)).toBeCloseTo(0.5, 9)
    expect(bell.probability(3)).toBeCloseTo(0.5, 9)
    expect(bell.probability(1)).toBeCloseTo(0, 9)
  })

  it('a fidelidade ignora a fase global e distingue estados', () => {
    const a = QuantumState.basis(1)
    expect(fidelity(a, a)).toBeCloseTo(1, 9)
    expect(fidelity(a, run([step('X')]))).toBeCloseTo(0, 9)
    expect(fidelity(run([step('H')]), run([step('H'), step('S')]))).toBeCloseTo(0.5, 9)
  })

  it('têm texto com explicação, e as cartas citadas existem', () => {
    for (const level of LEVELS) {
      const text = TEXTS[level.id]
      expect(text, level.id).toBeDefined()
      expect(text?.intro.length, level.id).toBeGreaterThanOrEqual(2)
      if (level.card !== undefined) expect(cards.has(level.card), level.card).toBe(true)
      for (const name of level.gates) expect(GATES[name]).toBeDefined()
    }
    expect(cards.has(FINAL_CARD)).toBe(true)
  })
})
