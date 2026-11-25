import { QuantumState, H, X, type Random } from '@ondara/quantum'

/** Canteiro: 0 é o da esquerda e 1 é o da direita. */
export type Bed = 0 | 1
export type Row = 'comum' | 'gemea'

/** Um tomate em superposição: está nos dois canteiros até alguém olhar. Olhar escolhe um. */
export function lookAtTomato(random: Random): Bed {
  const state = QuantumState.basis(1, 0).applyGate(H, 0)
  return state.measure(0, random).outcome === 0 ? 0 : 1
}

export interface PairResult {
  readonly first: Bed
  readonly second: Bed
  readonly same: boolean
}

/**
 * Um par de tomates. Na fileira comum, cada tomate é uma superposição independente. Na gêmea,
 * os dois nascem emaranhados (H no primeiro, depois um CNOT): olhar um decide o outro.
 */
export function harvestPair(row: Row, random: Random): PairResult {
  let state = QuantumState.basis(2, 0).applyGate(H, 0)
  state = row === 'gemea' ? state.applyGate(X, 1, [0]) : state.applyGate(H, 1)
  const index = state.sample(random)
  const first: Bed = (index & 1) === 0 ? 0 : 1
  const second: Bed = (index & 2) === 0 ? 0 : 1
  return { first, second, same: first === second }
}

/** Chance de um tomate colhido estar no ponto. */
export const RIPE_CHANCE = 0.75

/** Quantos dos `count` tomates colhidos estão no ponto. */
export function ripeCount(count: number, random: Random): number {
  let ripe = 0
  for (let i = 0; i < count; i++) if (random() < RIPE_CHANCE) ripe++
  return ripe
}

/** Chance de pelo menos `need` entre `count` tomates estarem no ponto (distribuição binomial). */
export function chanceOfEnough(count: number, need: number): number {
  const choose = (n: number, k: number): number => {
    let result = 1
    for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i
    return result
  }
  let total = 0
  for (let k = need; k <= count; k++) {
    total += choose(count, k) * RIPE_CHANCE ** k * (1 - RIPE_CHANCE) ** (count - k)
  }
  return total
}
