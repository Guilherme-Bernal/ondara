import { describe, expect, it } from 'vitest'

import { beat, beatPhase, biteAt, combined, heightAt, sumHeightAt } from './fishing'

describe('ondas', () => {
  it('em fase soma tudo e em oposição cancela', () => {
    expect(combined([0, 0])).toBeCloseTo(1, 9)
    expect(combined([0, 180])).toBeCloseTo(0, 9)
    expect(combined([0, 90])).toBeCloseTo(Math.SQRT1_2, 9)
  })

  it('três ondas defasadas em 120° se cancelam', () => {
    expect(combined([0, 120, 240])).toBeCloseTo(0, 9)
    expect(combined([0, 0, 0])).toBeCloseTo(1, 9)
  })

  it('o batimento sobe e desce a cada período', () => {
    expect(beat(0, 3)).toBeCloseTo(1, 9)
    expect(beat(1.5, 3)).toBeCloseTo(0, 9)
    expect(beat(3, 3)).toBeCloseTo(1, 9)
    expect(beatPhase(1.5, 3)).toBeCloseTo(180, 9)
  })

  it('o peixe só morde perto do pico', () => {
    expect(biteAt(0, 3)).toBe(true)
    expect(biteAt(0.2, 3)).toBe(true)
    expect(biteAt(0.5, 3)).toBe(false)
    expect(biteAt(1.5, 3)).toBe(false)
  })

  it('a soma das alturas segue a soma das ondas', () => {
    const a = { amplitude: 1, phase: 0 }
    const b = { amplitude: 1, phase: 180 }
    expect(sumHeightAt([a, b], 0.3, 2)).toBeCloseTo(0, 9)
    expect(sumHeightAt([a, a], 0.3, 2)).toBeCloseTo(2 * heightAt(a, 0.3, 2), 9)
  })
})
