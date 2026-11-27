import type { Random } from '@ondara/quantum'

import { chanceOfHeads, flipQuantum } from './coin'

/** Um passo da bolinha: 0 = esquerda (cara), 1 = direita (coroa). */
export type Step = 0 | 1

/** Segundos que a bolinha leva entre um pino e o seguinte. */
export const STEP_SECONDS = 0.3

export interface Flight {
  readonly id: number
  readonly path: readonly Step[]
  /** Balde onde cai: quantas vezes foi para a direita. */
  readonly bucket: number
  /** Segundos desde que foi solta. */
  t: number
}

/** Quanto dura a queda de uma bolinha numa tabuleiro com `rows` fileiras de pinos. */
export const flightSeconds = (rows: number): number => (rows + 1) * STEP_SECONDS

/** Quantas vezes a bolinha foi para a direita. */
export const bucketOf = (path: readonly Step[]): number =>
  path.reduce<number>((sum, step) => sum + step, 0)

/** Solta uma bolinha em pinos que mandam para a esquerda com chance `pLeft`. */
export function dropWithChance(rows: number, pLeft: number, random: Random): Step[] {
  return Array.from({ length: rows }, (): Step => (random() < pLeft ? 0 : 1))
}

/** Solta uma bolinha em pinos que medem um qubit inclinado `degrees` graus (cara = esquerda). */
export function dropWithQubit(rows: number, degrees: number, random: Random): Step[] {
  return Array.from({ length: rows }, (): Step => (flipQuantum(degrees, random) === 'cara' ? 0 : 1))
}

/** Combinações de n escolhe k (caminhos que levam ao balde k). */
export function paths(rows: number, bucket: number): number {
  if (bucket < 0 || bucket > rows) return 0
  let result = 1
  for (let i = 1; i <= bucket; i++) result = (result * (rows - bucket + i)) / i
  return Math.round(result)
}

/** Chance de a bolinha cair no balde `bucket`, se cada pino manda à direita com `pRight`. */
export function bucketChance(rows: number, bucket: number, pRight: number): number {
  if (bucket < 0 || bucket > rows) return 0
  return paths(rows, bucket) * pRight ** bucket * (1 - pRight) ** (rows - bucket)
}

/** Chances de todos os baldes, em ordem. */
export const bucketChances = (rows: number, pRight: number): number[] =>
  Array.from({ length: rows + 1 }, (_, bucket) => bucketChance(rows, bucket, pRight))

/** Chance de a bolinha ir à direita num pino, dado o ângulo do qubit. */
export const chanceRight = (degrees: number): number => 1 - chanceOfHeads(degrees)

/** O balde mais provável com pinos justos (o do meio). */
export const modeBucket = (rows: number): number => Math.floor(rows / 2)

/** Ângulo (em graus) que dá a chance de cara pedida, de 0 a 1. */
export function degreesForHeads(chance: number): number {
  return (2 * Math.acos(Math.sqrt(Math.min(1, Math.max(0, chance)))) * 180) / Math.PI
}
