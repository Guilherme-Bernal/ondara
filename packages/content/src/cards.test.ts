import { describe, expect, it } from 'vitest'

import { CardError, parseCards } from './cards'
import { assertCardsExist, parseDialogs } from './dialogs'

const card = {
  name: 'Ket',
  kind: 'fiction',
  rarity: 'common',
  tagline: 'Gato de laboratório',
  text: 'Entra por qualquer fresta.',
}

describe('parseCards', () => {
  it('lê cartas por id', () => {
    expect(parseCards({ ket: card }).get('ket')?.name).toBe('Ket')
  })

  it('rejeita tipo ou raridade desconhecidos', () => {
    expect(() => parseCards({ ket: { ...card, kind: 'lenda' } })).toThrow(CardError)
    expect(() => parseCards({ ket: { ...card, rarity: 'mítica' } })).toThrow(CardError)
  })
})

describe('assertCardsExist', () => {
  const cards = parseCards({ ket: card })

  it('aceita diálogos que dão cartas existentes', () => {
    const dialogs = parseDialogs({ a: { speaker: 'X', lines: ['oi'], grantsCard: 'ket' } })
    expect(() => {
      assertCardsExist(dialogs, cards)
    }).not.toThrow()
  })

  it('rejeita diálogo que dá uma carta que não existe', () => {
    const dialogs = parseDialogs({ a: { speaker: 'X', lines: ['oi'], grantsCard: 'fantasma' } })
    expect(() => {
      assertCardsExist(dialogs, cards)
    }).toThrow(/fantasma/)
  })
})
