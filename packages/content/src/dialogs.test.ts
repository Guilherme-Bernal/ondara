import { describe, expect, it } from 'vitest'

import { DialogError, parseDialogs } from './dialogs'

describe('parseDialogs', () => {
  it('lê diálogos por id', () => {
    const dialogs = parseDialogs({ oi: { speaker: 'Ket', lines: ['Miau.', 'Miau?'] } })
    expect(dialogs.get('oi')?.speaker).toBe('Ket')
    expect(dialogs.get('oi')?.lines).toHaveLength(2)
  })

  it('aceita um minijogo conhecido e rejeita um desconhecido', () => {
    const lines = ['Abra.']
    expect(parseDialogs({ a: { speaker: 'Ket', lines, opens: 'lab' } }).get('a')?.opens).toBe('lab')
    expect(() => parseDialogs({ a: { speaker: 'Ket', lines, opens: 'xadrez' } })).toThrow(
      DialogError,
    )
  })

  it('aceita uma variante com condição conhecida e rejeita uma desconhecida', () => {
    const base = { speaker: 'Placa', lines: ['Fechado.'] }
    const ok = parseDialogs({ a: { ...base, variant: { when: 'ready', use: 'b' } } })
    expect(ok.get('a')?.variant).toEqual({ when: 'ready', use: 'b' })
    expect(() => parseDialogs({ a: { ...base, variant: { when: 'sempre', use: 'b' } } })).toThrow(
      DialogError,
    )
  })

  it('rejeita diálogo sem falas ou sem quem fala', () => {
    expect(() => parseDialogs({ oi: { speaker: 'Ket', lines: [] } })).toThrow(DialogError)
    expect(() => parseDialogs({ oi: { lines: ['x'] } })).toThrow(DialogError)
  })
})
