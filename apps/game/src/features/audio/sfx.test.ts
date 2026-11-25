import { describe, expect, it } from 'vitest'

import { SFX } from './sfx'

describe('efeitos sonoros', () => {
  it('todos têm passos com valores que o Web Audio aceita', () => {
    for (const [name, def] of Object.entries(SFX)) {
      expect(def.steps.length, name).toBeGreaterThan(0)
      for (const step of def.steps) {
        // As rampas exponenciais não aceitam zero nem negativos.
        expect(step.from, name).toBeGreaterThan(0)
        expect(step.to, name).toBeGreaterThan(0)
        expect(step.start, name).toBeGreaterThanOrEqual(0)
        expect(step.dur, name).toBeGreaterThan(0)
        expect(step.gain, name).toBeGreaterThan(0)
        expect(step.gain, name).toBeLessThanOrEqual(0.35)
      }
    }
  })

  it('nenhum efeito dura mais de 1,5 segundo', () => {
    for (const [name, def] of Object.entries(SFX)) {
      const end = Math.max(...def.steps.map((s) => s.start + s.dur))
      expect(end, name).toBeLessThanOrEqual(1.5)
    }
  })
})
