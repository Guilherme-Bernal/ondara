import { describe, expect, it } from 'vitest'

import { QUESTIONS } from './questions'

describe('QUESTIONS', () => {
  it('têm ids únicos e uma resposta certa que existe', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length)
    for (const q of QUESTIONS) {
      expect(q.options.length, q.id).toBeGreaterThanOrEqual(2)
      expect(q.options.at(q.answer), q.id).toBeDefined()
      expect(new Set(q.options).size, q.id).toBe(q.options.length)
    }
  })

  it('a resposta certa muda de posição ao longo do desafio', () => {
    expect(new Set(QUESTIONS.map((q) => q.answer)).size).toBeGreaterThan(1)
  })
})
