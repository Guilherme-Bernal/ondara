import { describe, expect, it } from 'vitest'

import { frequencyOf } from './notes'
import { parsePattern, patternLength, SONGS } from './songs'

describe('parsePattern', () => {
  it('lê notas, pausas e acordes', () => {
    expect(parsePattern('C4:1 R:0.5 E4+G4:2')).toEqual([
      { beat: 0, length: 1, midi: 60 },
      { beat: 1.5, length: 2, midi: 64 },
      { beat: 1.5, length: 2, midi: 67 },
    ])
    expect(patternLength('C4:1 R:0.5 E4+G4:2')).toBe(3.5)
  })

  it('recusa trechos inválidos', () => {
    expect(() => parsePattern('C4')).toThrow()
    expect(() => parsePattern('C4:0')).toThrow()
    expect(() => parsePattern('X9:1')).toThrow()
  })
})

describe('músicas', () => {
  const songs = Object.values(SONGS)

  it('existe uma música para cada id', () => {
    for (const [id, song] of Object.entries(SONGS)) expect(song.id).toBe(id)
  })

  it('todas as faixas fecham o loop no mesmo ponto', () => {
    for (const song of songs) {
      for (const track of song.tracks) {
        const end = Math.max(...track.notes.map((n) => n.beat + n.length))
        // A faixa pode terminar em pausa, mas nunca passa do loop.
        expect(end, `${song.id}/${track.voice}`).toBeLessThanOrEqual(song.beats)
        for (const note of track.notes) expect(note.beat).toBeGreaterThanOrEqual(0)
      }
      const longest = Math.max(
        ...song.tracks.map((t) => Math.max(...t.notes.map((n) => n.beat + n.length))),
      )
      expect(longest, song.id).toBe(song.beats)
    }
  })

  it('o loop dura entre 15 e 60 segundos e todas as notas estão em faixa audível', () => {
    for (const song of songs) {
      const seconds = (song.beats * 60) / song.bpm
      expect(seconds, song.id).toBeGreaterThan(15)
      expect(seconds, song.id).toBeLessThan(60)
      for (const track of song.tracks) {
        for (const note of track.notes) {
          expect(frequencyOf(note.midi), `${song.id}/${track.voice}`).toBeGreaterThan(30)
          expect(frequencyOf(note.midi), `${song.id}/${track.voice}`).toBeLessThan(4200)
        }
      }
    }
  })

  it('os volumes das faixas são razoáveis', () => {
    for (const song of songs) {
      for (const track of song.tracks) {
        expect(track.gain).toBeGreaterThan(0)
        expect(track.gain).toBeLessThanOrEqual(0.4)
      }
    }
  })
})
