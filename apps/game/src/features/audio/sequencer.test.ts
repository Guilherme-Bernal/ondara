import { describe, expect, it } from 'vitest'

import { notesInWindow } from './sequencer'
import type { Song } from './songs'

const SONG: Song = {
  id: 'vale',
  bpm: 60,
  beats: 4,
  tracks: [
    {
      voice: 'lead',
      gain: 0.5,
      notes: [
        { beat: 0, length: 1, midi: 60 },
        { beat: 2, length: 2, midi: 64 },
      ],
    },
  ],
}

describe('notesInWindow', () => {
  it('devolve só as notas que começam dentro da janela', () => {
    const notes = notesInWindow(SONG, 10, 10, 12)
    expect(notes.map((n) => n.midi)).toEqual([60])
    expect(notes[0]?.time).toBe(10)
    expect(notes[0]?.duration).toBe(1)
  })

  it('repete o loop depois do fim', () => {
    const notes = notesInWindow(SONG, 0, 0, 9)
    expect(notes.map((n) => [n.time, n.midi])).toEqual([
      [0, 60],
      [2, 64],
      [4, 60],
      [6, 64],
      [8, 60],
    ])
  })

  it('janelas seguidas não repetem nem perdem notas', () => {
    const whole = notesInWindow(SONG, 5, 5, 25).map((n) => n.time)
    const pieces: number[] = []
    for (let from = 5; from < 25; from += 0.37) {
      pieces.push(...notesInWindow(SONG, 5, from, Math.min(from + 0.37, 25)).map((n) => n.time))
    }
    expect(pieces).toEqual(whole)
  })

  it('não toca nada antes do início da música', () => {
    expect(notesInWindow(SONG, 10, 0, 9.9)).toEqual([])
  })
})
