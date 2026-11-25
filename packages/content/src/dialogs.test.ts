import { describe, expect, it } from 'vitest'

import { DialogError, parseDialogs } from './dialogs'

describe('parseDialogs', () => {
  it('lê diálogos por id', () => {
    const dialogs = parseDialogs({ oi: { speaker: 'Ket', lines: ['Miau.', 'Miau?'] } })
    expect(dialogs.get('oi')?.speaker).toBe('Ket')
    expect(dialogs.get('oi')?.lines).toHaveLength(2)
  })

  it('rejeita diálogo sem falas ou sem quem fala', () => {
    expect(() => parseDialogs({ oi: { speaker: 'Ket', lines: [] } })).toThrow(DialogError)
    expect(() => parseDialogs({ oi: { lines: ['x'] } })).toThrow(DialogError)
  })
})
