import { describe, expect, it } from 'vitest'

import { frequencyOf, midiOf } from './notes'

describe('notas', () => {
  it('converte nomes em números MIDI', () => {
    expect(midiOf('C4')).toBe(60)
    expect(midiOf('A4')).toBe(69)
    expect(midiOf('C#3')).toBe(49)
    expect(midiOf('Bb2')).toBe(46)
  })

  it('A4 é 440 Hz e a oitava dobra a frequência', () => {
    expect(frequencyOf(69)).toBeCloseTo(440, 6)
    expect(frequencyOf(81)).toBeCloseTo(880, 6)
    expect(frequencyOf(midiOf('C4'))).toBeCloseTo(261.63, 1)
  })

  it('recusa nota inválida', () => {
    expect(() => midiOf('H4')).toThrow()
    expect(() => midiOf('C')).toThrow()
  })
})
