import type { Random } from '@ondara/quantum'

/** Quantos bits o ruído vira em cada envio. */
export const NOISE_FLIPS = 2
/** Quantas cópias de cada bit o jogador pode escolher mandar. */
export const REDUNDANCIES = [1, 3] as const
export type Redundancy = (typeof REDUNDANCIES)[number]

/** Os 8 bits de um byte, do mais pesado ao menos pesado. */
export function toBits(value: number): number[] {
  return Array.from({ length: 8 }, (_, i) => (value >> (7 - i)) & 1)
}

/** Repete cada bit `copies` vezes: 1,0 com 3 cópias vira 1,1,1,0,0,0. */
export function encode(bits: readonly number[], copies: number): number[] {
  return bits.flatMap((bit) => Array.from({ length: copies }, () => bit))
}

/** Votação: em cada grupo de `copies` bits, vence o valor que aparece mais vezes. */
export function decode(received: readonly number[], copies: number): number[] {
  const bits: number[] = []
  for (let start = 0; start < received.length; start += copies) {
    const ones = received.slice(start, start + copies).reduce((total, bit) => total + bit, 0)
    bits.push(ones * 2 > copies ? 1 : 0)
  }
  return bits
}

/** Sorteia `count` posições diferentes entre 0 e `length - 1`. */
export function pickPositions(length: number, count: number, random: Random): number[] {
  const positions: number[] = []
  while (positions.length < Math.min(count, length)) {
    const position = Math.floor(random() * length)
    if (!positions.includes(position)) positions.push(position)
  }
  return positions.sort((a, b) => a - b)
}

export interface Transmission {
  readonly message: readonly number[]
  readonly copies: number
  readonly sent: readonly number[]
  /** Quais bits do envio o canal virou. */
  readonly flipped: readonly boolean[]
  readonly received: readonly number[]
  readonly decoded: readonly number[]
  readonly ok: boolean
}

/** Manda a mensagem pelo canal ruidoso: codifica, vira bits ao acaso, decodifica e confere. */
export function transmit(message: readonly number[], copies: number, random: Random): Transmission {
  const sent = encode(message, copies)
  const hit = pickPositions(sent.length, NOISE_FLIPS, random)
  const flipped = sent.map((_, i) => hit.includes(i))
  const received = sent.map((bit, i) => (flipped[i] ? 1 - bit : bit))
  const decoded = decode(received, copies)
  return {
    message,
    copies,
    sent,
    flipped,
    received,
    decoded,
    ok: decoded.every((bit, i) => bit === message.at(i)),
  }
}
