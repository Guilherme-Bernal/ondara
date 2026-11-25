import type { Song, VoiceName } from './songs'

export interface ScheduledNote {
  /** Instante, no relógio do áudio, em segundos. */
  readonly time: number
  /** Duração em segundos. */
  readonly duration: number
  readonly midi: number
  readonly voice: VoiceName
  readonly gain: number
}

/**
 * Notas da música que começam em [from, to), com o loop começando em `origin`
 * (tudo em segundos). Janelas seguidas (uma termina onde a outra começa) nunca
 * repetem nem perdem notas, inclusive na virada do loop.
 */
export function notesInWindow(
  song: Song,
  origin: number,
  from: number,
  to: number,
): ScheduledNote[] {
  const secondsPerBeat = 60 / song.bpm
  const loopSeconds = song.beats * secondsPerBeat
  const notes: ScheduledNote[] = []
  for (let loop = Math.max(0, Math.floor((from - origin) / loopSeconds)); ; loop++) {
    const loopStart = origin + loop * loopSeconds
    if (loopStart >= to) break
    for (const track of song.tracks) {
      for (const note of track.notes) {
        const time = loopStart + note.beat * secondsPerBeat
        if (time >= from && time < to) {
          notes.push({
            time,
            duration: note.length * secondsPerBeat,
            midi: note.midi,
            voice: track.voice,
            gain: track.gain,
          })
        }
      }
    }
  }
  return notes.sort((a, b) => a.time - b.time)
}
