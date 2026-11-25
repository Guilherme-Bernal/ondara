import { QuantumState, rotationY, type Random } from '@ondara/quantum'

export type Face = 'cara' | 'coroa'

/** Lança uma moeda comum: 50% para cada lado. */
export function flipFair(random: Random): Face {
  return random() < 0.5 ? 'cara' : 'coroa'
}

/** Quantas caras saem em `count` lançamentos de moeda comum. */
export function countHeads(count: number, random: Random): number {
  let heads = 0
  for (let i = 0; i < count; i++) if (flipFair(random) === 'cara') heads++
  return heads
}

/**
 * A moeda quântica do Ket: o qubit começa em |0> (cara) e a porta de rotação o inclina
 * `degrees` graus. A chance de coroa é a de medir 1, e a de cara é o que sobra.
 */
export function quantumState(degrees: number): QuantumState {
  return QuantumState.basis(1, 0).applyGate(rotationY((degrees * Math.PI) / 180), 0)
}

/** Chance de cara, entre 0 e 1, para um ângulo em graus. */
export function chanceOfHeads(degrees: number): number {
  return 1 - quantumState(degrees).probabilityOfOne(0)
}

/** Lança a moeda quântica: mede o qubit. */
export function flipQuantum(degrees: number, random: Random): Face {
  return quantumState(degrees).measure(0, random).outcome === 0 ? 'cara' : 'coroa'
}
