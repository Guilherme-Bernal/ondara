const SEMITONES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** Número MIDI de uma nota escrita como "C4", "F#3" ou "Bb2" (C4 = 60, A4 = 69). */
export function midiOf(name: string): number {
  const match = /^([A-G])([#b]?)(\d)$/.exec(name)
  if (!match) throw new Error(`Nota inválida: "${name}"`)
  const [, letter = '', accidental = '', octave = '0'] = match
  const shift = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0
  return (SEMITONES[letter] ?? 0) + shift + (Number(octave) + 1) * 12
}

/** Frequência em Hz de um número MIDI (afinação A4 = 440 Hz). */
export function frequencyOf(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}
