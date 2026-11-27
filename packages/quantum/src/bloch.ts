import type { QuantumState } from './state'

/** Posição de um qubit na esfera de Bloch: x e y no plano do equador, z de |0> (cima) a |1> (baixo). */
export interface BlochVector {
  readonly x: number
  readonly y: number
  readonly z: number
}

/**
 * Vetor de Bloch de um qubit de um estado de qualquer tamanho, a partir da matriz densidade
 * reduzida (traço sobre os outros qubits). Para um qubit sozinho em estado puro o vetor tem
 * comprimento 1. Se o qubit está emaranhado com outro, o vetor encolhe: em um estado de Bell
 * ele chega a 0, o centro da esfera.
 */
export function blochVector(state: QuantumState, qubit: number): BlochVector {
  const bit = 1 << qubit
  let rho00 = 0
  let rho11 = 0
  let re01 = 0
  let im01 = 0
  for (let index = 0; index < state.dimension; index++) {
    if ((index & bit) !== 0) continue
    const a = state.amplitude(index)
    const b = state.amplitude(index | bit)
    rho00 += a.re * a.re + a.im * a.im
    rho11 += b.re * b.re + b.im * b.im
    // a · conj(b)
    re01 += a.re * b.re + a.im * b.im
    im01 += a.im * b.re - a.re * b.im
  }
  return { x: 2 * re01, y: -2 * im01, z: rho00 - rho11 }
}

/** Comprimento do vetor de Bloch: 1 = estado puro do qubit, 0 = totalmente emaranhado. */
export const blochLength = (vector: BlochVector): number => Math.hypot(vector.x, vector.y, vector.z)
