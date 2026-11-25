import { createRng } from '@ondara/quantum'
import { describe, expect, it } from 'vitest'

import { cards } from '../journal/cards'
import { COUPON_DISCOUNT, discounted, PROBLEMS, QUESTIONS, STOCK, pickQuestions } from './market'

describe('mercadinho', () => {
  it('todo item à venda é uma carta que existe, sem repetir', () => {
    expect(new Set(STOCK.map((item) => item.card)).size).toBe(STOCK.length)
    for (const item of STOCK) expect(cards.has(item.card), item.card).toBe(true)
  })

  it('o preço segue a raridade', () => {
    const price = { common: 6, rare: 12, legendary: 25 }
    for (const item of STOCK) {
      expect(item.price, item.card).toBe(price[cards.get(item.card)?.rarity ?? 'common'])
    }
  })

  it('o cupom tira 30% e arredonda para cima', () => {
    expect(COUPON_DISCOUNT).toBe(0.3)
    expect(discounted(10)).toBe(7)
    expect(discounted(12)).toBe(9)
    expect(discounted(25)).toBe(18)
    expect(discounted(1)).toBe(1)
  })

  it('perguntas e problemas têm ids únicos e a resposta aponta para uma opção', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length)
    expect(new Set(PROBLEMS.map((p) => p.id)).size).toBe(PROBLEMS.length)
    for (const item of [...QUESTIONS, ...PROBLEMS]) {
      expect(item.answer, item.id).toBeGreaterThanOrEqual(0)
      expect(item.answer, item.id).toBeLessThan(item.options.length)
      expect(new Set(item.options).size, item.id).toBe(item.options.length)
    }
  })

  it('a dupla faz perguntas dos dois lados', () => {
    expect(QUESTIONS.some((q) => q.speaker === 'erdos')).toBe(true)
    expect(QUESTIONS.some((q) => q.speaker === 'backus')).toBe(true)
  })

  it('sorteia perguntas diferentes e de modo determinístico', () => {
    const first = pickQuestions(createRng(3), 5)
    expect(first).toHaveLength(5)
    expect(new Set(first.map((q) => q.id)).size).toBe(5)
    expect(pickQuestions(createRng(3), 5).map((q) => q.id)).toEqual(first.map((q) => q.id))
  })
})
