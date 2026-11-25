import { midiOf } from './notes'

export type VoiceName = 'lead' | 'tri' | 'pad' | 'bell' | 'pluck' | 'hat' | 'snare' | 'kick'
export type SongId = 'title' | 'vale' | 'house' | 'lab' | 'binary' | 'ending'

export interface NoteEvent {
  /** Em que tempo (batida) a nota começa, contado do início do loop. */
  readonly beat: number
  /** Duração em batidas. */
  readonly length: number
  readonly midi: number
}

export interface Track {
  readonly voice: VoiceName
  /** Volume da faixa, de 0 a 1. */
  readonly gain: number
  readonly notes: readonly NoteEvent[]
}

export interface Song {
  readonly id: SongId
  readonly bpm: number
  /** Duração do loop em batidas. */
  readonly beats: number
  readonly tracks: readonly Track[]
}

/**
 * Lê uma pauta em texto: notas separadas por espaço no formato `Nota:batidas`.
 * `R:1` é pausa e `C4+E4+G4:2` é um acorde. Ex.: "E4:1 G4:0.5 R:0.5 C4+E4:2".
 */
export function parsePattern(text: string): NoteEvent[] {
  const events: NoteEvent[] = []
  let beat = 0
  for (const token of text.trim().split(/\s+/)) {
    const [pitches, lengthText] = token.split(':')
    const length = Number(lengthText)
    if (!Number.isFinite(length) || length <= 0) {
      throw new Error(`Trecho inválido na pauta: "${token}"`)
    }
    if (pitches !== 'R') {
      for (const name of pitches.split('+')) events.push({ beat, length, midi: midiOf(name) })
    }
    beat += length
  }
  return events
}

/** Duração total (em batidas) de uma pauta, contando as pausas. */
export function patternLength(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .reduce((total, token) => total + Number(token.split(':')[1]), 0)
}

interface TrackSpec {
  readonly voice: VoiceName
  readonly gain: number
  readonly pattern: string
}

function makeSong(id: SongId, bpm: number, specs: readonly TrackSpec[]): Song {
  const lengths = specs.map((spec) => patternLength(spec.pattern))
  return {
    id,
    bpm,
    beats: Math.max(...lengths),
    tracks: specs.map((spec) => ({
      voice: spec.voice,
      gain: spec.gain,
      notes: parsePattern(spec.pattern),
    })),
  }
}

/** Um acorde com as notas que cada faixa de acompanhamento toca. */
interface Chord {
  /** Baixo: nota grave, a mesma uma oitava acima e a quinta. */
  readonly bass: readonly [string, string, string]
  /** Arpejo: quatro notas, da mais grave à mais aguda. */
  readonly arp: readonly [string, string, string, string]
  /** Cama sonora: as notas tocadas juntas. */
  readonly pad: string
}

/** Baixo em movimento: raiz, raiz oitavada e quinta, num compasso de 4 batidas. */
const walkingBass = (chords: readonly Chord[]): string =>
  chords.map(({ bass: [a, b, c] }) => `${a}:1 ${a}:0.5 ${b}:0.5 ${c}:1 ${a}:1`).join(' ')

/** Baixo parado: uma nota por compasso. */
const heldBass = (chords: readonly Chord[]): string =>
  chords.map(({ bass }) => `${bass[0]}:4`).join(' ')

/** Arpejo de um compasso por acorde, seguindo a ordem de notas `order`. */
const arpeggio = (chords: readonly Chord[], order: readonly number[], length: number): string =>
  chords
    .map(({ arp }) => order.map((index) => `${arp[index] ?? 'R'}:${String(length)}`).join(' '))
    .join(' ')

const pads = (chords: readonly Chord[]): string => chords.map(({ pad }) => `${pad}:4`).join(' ')

const repeat = (text: string, times: number): string => Array(times).fill(text).join(' ')

const EIGHTHS = [0, 1, 2, 3, 2, 1, 2, 1] as const
const SIXTEENTHS = [0, 2, 1, 3, 2, 3, 1, 2, 0, 2, 1, 3, 2, 3, 1, 2] as const

// Ré menor: calmo, com cara de aventura.
const D_MINOR = {
  dm: { bass: ['D2', 'D3', 'A2'], arp: ['D3', 'F3', 'A3', 'D4'], pad: 'D3+F3+A3' },
  bb: { bass: ['Bb1', 'Bb2', 'F2'], arp: ['Bb2', 'D3', 'F3', 'Bb3'], pad: 'Bb2+D3+F3' },
  f: { bass: ['F2', 'F3', 'C3'], arp: ['F3', 'A3', 'C4', 'F4'], pad: 'A2+C3+F3' },
  c: { bass: ['C2', 'C3', 'G2'], arp: ['C3', 'E3', 'G3', 'C4'], pad: 'G2+C3+E3' },
  a: { bass: ['A1', 'A2', 'E2'], arp: ['A2', 'C#3', 'E3', 'A3'], pad: 'A2+C#3+E3' },
} satisfies Record<string, Chord>

const GM: Chord = { bass: ['G1', 'G2', 'D2'], arp: ['G2', 'Bb2', 'D3', 'G3'], pad: 'G2+Bb2+D3' }

// Parte A (tema) e parte B (contraste), 8 compassos cada.
const VALE_A = [
  D_MINOR.dm,
  D_MINOR.bb,
  D_MINOR.f,
  D_MINOR.c,
  D_MINOR.dm,
  D_MINOR.bb,
  D_MINOR.c,
  D_MINOR.a,
]
const VALE_B = [GM, D_MINOR.dm, D_MINOR.bb, D_MINOR.f, GM, D_MINOR.bb, D_MINOR.c, D_MINOR.a]
const VALE_CHORDS = [...VALE_A, ...VALE_B]

const vale = makeSong('vale', 96, [
  {
    voice: 'lead',
    gain: 0.16,
    pattern: [
      'A4:1 D5:1 F5:1.5 E5:0.5',
      'D5:2 C5:1 Bb4:1',
      'A4:1 C5:1 F5:1.5 E5:0.5',
      'E5:2 D5:1 C5:1',
      'D5:1 F5:1 A5:1.5 G5:0.5',
      'F5:2 D5:1 Bb4:1',
      'G4:1 C5:1 E5:1 G5:1',
      'E5:2 C#5:1 A4:1',
      'G5:1 F5:1 D5:1 Bb4:1',
      'A4:1 D5:1 F5:2',
      'D5:1.5 C5:0.5 Bb4:2',
      'C5:1 F5:1 A5:2',
      'G5:1.5 F5:0.5 D5:1 Bb4:1',
      'D5:1 F5:1 Bb5:2',
      'C6:1 B5:1 G5:1 E5:1',
      'E5:1 A5:1 C#6:1 E6:1',
    ].join(' '),
  },
  { voice: 'pluck', gain: 0.07, pattern: arpeggio(VALE_CHORDS, EIGHTHS, 0.5) },
  { voice: 'tri', gain: 0.22, pattern: walkingBass(VALE_CHORDS) },
  { voice: 'pad', gain: 0.07, pattern: pads(VALE_CHORDS) },
])

// Dó maior, andamento lento: caixinha de música.
const C_MAJOR = {
  c: { bass: ['C2', 'C3', 'G2'], arp: ['C3', 'E3', 'G3', 'C4'], pad: 'C3+E3+G3' },
  am: { bass: ['A1', 'A2', 'E2'], arp: ['A2', 'C3', 'E3', 'A3'], pad: 'A2+C3+E3' },
  f: { bass: ['F2', 'F3', 'C3'], arp: ['F3', 'A3', 'C4', 'F4'], pad: 'A2+C3+F3' },
  g: { bass: ['G1', 'G2', 'D2'], arp: ['G2', 'B2', 'D3', 'G3'], pad: 'G2+B2+D3' },
} satisfies Record<string, Chord>

const HOUSE_CHORDS = [
  C_MAJOR.c,
  C_MAJOR.am,
  C_MAJOR.f,
  C_MAJOR.g,
  C_MAJOR.c,
  C_MAJOR.am,
  C_MAJOR.f,
  C_MAJOR.g,
]

const house = makeSong('house', 72, [
  {
    voice: 'bell',
    gain: 0.2,
    pattern: [
      'E5:1 G5:1 E5:1 C5:1',
      'C5:1 E5:1 A4:2',
      'A4:1 C5:1 F5:1 C5:1',
      'B4:1 D5:1 G4:2',
      'E5:1 G5:1 C6:1 G5:1',
      'E5:1 C5:1 A4:2',
      'F5:1 A5:1 G5:1 F5:1',
      'D5:2 B4:1 G4:1',
    ].join(' '),
  },
  { voice: 'pluck', gain: 0.05, pattern: arpeggio(HOUSE_CHORDS, EIGHTHS, 0.5) },
  { voice: 'tri', gain: 0.16, pattern: heldBass(HOUSE_CHORDS) },
  { voice: 'pad', gain: 0.06, pattern: pads(HOUSE_CHORDS) },
])

// Lá menor: misterioso e lento, para a tela de título.
const A_MINOR = {
  am: { bass: ['A1', 'A2', 'E2'], arp: ['A2', 'C3', 'E3', 'A3'], pad: 'A2+E3+A3' },
  f: { bass: ['F1', 'F2', 'C2'], arp: ['F2', 'A2', 'C3', 'F3'], pad: 'F2+C3+A3' },
  c: { bass: ['C2', 'C3', 'G2'], arp: ['C3', 'E3', 'G3', 'C4'], pad: 'C3+G3+E4' },
  g: { bass: ['G1', 'G2', 'D2'], arp: ['G2', 'B2', 'D3', 'G3'], pad: 'G2+D3+B3' },
  e: { bass: ['E2', 'E3', 'B2'], arp: ['E3', 'G#3', 'B3', 'E4'], pad: 'E3+G#3+B3' },
} satisfies Record<string, Chord>

const TITLE_CHORDS = [
  A_MINOR.am,
  A_MINOR.am,
  A_MINOR.f,
  A_MINOR.f,
  A_MINOR.c,
  A_MINOR.c,
  A_MINOR.g,
  A_MINOR.e,
]

const title = makeSong('title', 66, [
  {
    voice: 'bell',
    gain: 0.22,
    pattern: [
      'E5:2 A5:2',
      'C6:1 B5:1 A5:2',
      'A5:2 F5:2',
      'G5:1 F5:1 C5:2',
      'E5:2 G5:2',
      'E5:1 D5:1 C5:2',
      'D5:2 B4:2',
      'B4:1 G#4:1 E5:2',
    ].join(' '),
  },
  { voice: 'pluck', gain: 0.05, pattern: arpeggio(TITLE_CHORDS, EIGHTHS, 0.5) },
  { voice: 'tri', gain: 0.18, pattern: heldBass(TITLE_CHORDS) },
  { voice: 'pad', gain: 0.1, pattern: pads(TITLE_CHORDS) },
])

// Mi menor com cara de laboratório: pulsante e etéreo.
const E_MINOR = {
  em: { bass: ['E2', 'E3', 'B2'], arp: ['E3', 'G3', 'B3', 'E4'], pad: 'E3+G3+B3' },
  c: { bass: ['C2', 'C3', 'G2'], arp: ['C3', 'E3', 'G3', 'B3'], pad: 'C3+E3+B3' },
  am: { bass: ['A1', 'A2', 'E2'], arp: ['A2', 'C3', 'E3', 'A3'], pad: 'A2+C3+E3' },
  b: { bass: ['B1', 'B2', 'F#2'], arp: ['B2', 'D#3', 'F#3', 'B3'], pad: 'B2+D#3+F#3' },
} satisfies Record<string, Chord>

const LAB_CHORDS = [
  E_MINOR.em,
  E_MINOR.c,
  E_MINOR.am,
  E_MINOR.b,
  E_MINOR.em,
  E_MINOR.c,
  E_MINOR.am,
  E_MINOR.b,
]

const lab = makeSong('lab', 84, [
  {
    voice: 'bell',
    gain: 0.18,
    pattern: [
      'B4:1.5 E5:0.5 G5:2',
      'E5:1 G5:1 B5:2',
      'A4:1.5 C5:0.5 E5:2',
      'F#5:2 D#5:1 B4:1',
      'G5:1 B5:1 E6:2',
      'E5:1 G5:1 C6:2',
      'C5:1 E5:1 A5:2',
      'D#5:2 F#5:1 B4:1',
    ].join(' '),
  },
  { voice: 'pluck', gain: 0.06, pattern: arpeggio(LAB_CHORDS, SIXTEENTHS, 0.25) },
  { voice: 'tri', gain: 0.2, pattern: heldBass(LAB_CHORDS) },
  { voice: 'pad', gain: 0.09, pattern: pads(LAB_CHORDS) },
])

// Dó maior animado: o desafio de binário do Shannon.
const BINARY_CHORDS = [
  C_MAJOR.c,
  C_MAJOR.g,
  C_MAJOR.am,
  C_MAJOR.f,
  C_MAJOR.c,
  C_MAJOR.g,
  C_MAJOR.am,
  C_MAJOR.f,
]

const binary = makeSong('binary', 120, [
  {
    voice: 'lead',
    gain: 0.13,
    pattern: [
      'E5:0.5 G5:0.5 E5:0.5 C5:0.5 D5:1 E5:1',
      'D5:0.5 G5:0.5 B5:0.5 G5:0.5 A5:1 G5:1',
      'C5:0.5 E5:0.5 A5:0.5 E5:0.5 C6:1 A5:1',
      'A5:0.5 F5:0.5 C5:0.5 F5:0.5 G5:1 E5:1',
      'G5:0.5 E5:0.5 G5:0.5 C6:0.5 B5:1 G5:1',
      'B5:0.5 G5:0.5 D5:0.5 G5:0.5 F#5:1 D5:1',
      'E5:0.5 A5:0.5 C6:0.5 A5:0.5 E5:1 C5:1',
      'C6:0.5 A5:0.5 F5:0.5 A5:0.5 G5:1 E5:1',
    ].join(' '),
  },
  { voice: 'pluck', gain: 0.06, pattern: arpeggio(BINARY_CHORDS, SIXTEENTHS, 0.25) },
  { voice: 'tri', gain: 0.22, pattern: walkingBass(BINARY_CHORDS) },
  { voice: 'kick', gain: 0.3, pattern: repeat('C2:1 R:1 C2:1 R:1', 8) },
  { voice: 'snare', gain: 0.1, pattern: repeat('R:1 C4:1 R:1 C4:1', 8) },
  {
    voice: 'hat',
    gain: 0.05,
    pattern: repeat('R:0.5 C6:0.5 R:0.5 C6:0.5 R:0.5 C6:0.5 R:0.5 C6:0.5', 8),
  },
])

// Ré maior: fim de capítulo, esperançoso.
const D_MAJOR = {
  d: { bass: ['D2', 'D3', 'A2'], arp: ['D3', 'F#3', 'A3', 'D4'], pad: 'D3+F#3+A3' },
  a: { bass: ['A1', 'A2', 'E2'], arp: ['A2', 'C#3', 'E3', 'A3'], pad: 'A2+C#3+E3' },
  bm: { bass: ['B1', 'B2', 'F#2'], arp: ['B2', 'D3', 'F#3', 'B3'], pad: 'B2+D3+F#3' },
  g: { bass: ['G1', 'G2', 'D2'], arp: ['G2', 'B2', 'D3', 'G3'], pad: 'G2+B2+D3' },
} satisfies Record<string, Chord>

const ENDING_CHORDS = [
  D_MAJOR.d,
  D_MAJOR.a,
  D_MAJOR.bm,
  D_MAJOR.g,
  D_MAJOR.d,
  D_MAJOR.a,
  D_MAJOR.g,
  D_MAJOR.a,
]

const ending = makeSong('ending', 80, [
  {
    voice: 'bell',
    gain: 0.22,
    pattern: [
      'F#5:1 A5:1 D6:2',
      'E5:1 A5:1 C#6:2',
      'D5:1 F#5:1 B5:2',
      'B5:1 G5:1 D5:2',
      'A5:1 F#5:1 D6:2',
      'C#6:1 E6:1 A5:2',
      'B5:1 D6:1 G5:2',
      'E6:2 C#6:1 A5:1',
    ].join(' '),
  },
  { voice: 'pluck', gain: 0.06, pattern: arpeggio(ENDING_CHORDS, EIGHTHS, 0.5) },
  { voice: 'tri', gain: 0.2, pattern: walkingBass(ENDING_CHORDS) },
  { voice: 'pad', gain: 0.1, pattern: pads(ENDING_CHORDS) },
])

/** Todas as músicas do jogo. */
export const SONGS: Readonly<Record<SongId, Song>> = { title, vale, house, lab, binary, ending }
