import { complex, type Complex } from './complex'
import type { Gate } from './gates'
import type { Random } from './rng'

export interface MeasurementResult {
  readonly outcome: 0 | 1
  /** Estado depois do colapso, já renormalizado. */
  readonly state: QuantumState
}

/**
 * Estado puro de n qubits, imutável: toda operação devolve um novo estado.
 *
 * Convenção: o qubit 0 é o bit menos significativo do índice da base.
 * Por exemplo, em 2 qubits o índice 0b10 (2) significa qubit 1 = |1> e qubit 0 = |0>.
 */
export class QuantumState {
  readonly qubits: number
  readonly dimension: number
  /** Amplitudes intercaladas: [re0, im0, re1, im1, ...]. */
  readonly #amplitudes: Float64Array

  private constructor(qubits: number, amplitudes: Float64Array) {
    this.qubits = qubits
    this.dimension = 1 << qubits
    this.#amplitudes = amplitudes
  }

  /** Estado da base computacional |index>. O padrão é |00...0>. */
  static basis(qubits: number, index = 0): QuantumState {
    if (!Number.isInteger(qubits) || qubits < 1 || qubits > 20) {
      throw new RangeError(`Número de qubits inválido: ${String(qubits)} (use de 1 a 20).`)
    }
    const dimension = 1 << qubits
    if (!Number.isInteger(index) || index < 0 || index >= dimension) {
      throw new RangeError(`Índice fora da base: ${String(index)}.`)
    }
    const amplitudes = new Float64Array(dimension * 2)
    amplitudes[index * 2] = 1
    return new QuantumState(qubits, amplitudes)
  }

  amplitude(index: number): Complex {
    this.#assertIndex(index)
    return complex(this.#amplitudes[index * 2] ?? 0, this.#amplitudes[index * 2 + 1] ?? 0)
  }

  probability(index: number): number {
    const { re, im } = this.amplitude(index)
    return re * re + im * im
  }

  probabilities(): number[] {
    return Array.from({ length: this.dimension }, (_, index) => this.probability(index))
  }

  /** Probabilidade de medir 1 no qubit informado. */
  probabilityOfOne(qubit: number): number {
    this.#assertQubit(qubit)
    const bit = 1 << qubit
    let total = 0
    for (let index = 0; index < this.dimension; index++) {
      if ((index & bit) !== 0) total += this.probability(index)
    }
    return total
  }

  /** Aplica uma porta de 1 qubit, opcionalmente controlada por outros qubits. */
  applyGate(gate: Gate, target: number, controls: readonly number[] = []): QuantumState {
    this.#assertQubit(target)
    let controlMask = 0
    for (const control of controls) {
      this.#assertQubit(control)
      if (control === target) {
        throw new RangeError('O qubit alvo não pode ser também controle.')
      }
      controlMask |= 1 << control
    }

    const targetBit = 1 << target
    const next = new Float64Array(this.#amplitudes)
    const [m00, m01, m10, m11] = gate

    for (let low = 0; low < this.dimension; low++) {
      if ((low & targetBit) !== 0 || (low & controlMask) !== controlMask) continue
      const high = low | targetBit
      const a0 = this.amplitude(low)
      const a1 = this.amplitude(high)

      next[low * 2] = m00.re * a0.re - m00.im * a0.im + (m01.re * a1.re - m01.im * a1.im)
      next[low * 2 + 1] = m00.re * a0.im + m00.im * a0.re + (m01.re * a1.im + m01.im * a1.re)
      next[high * 2] = m10.re * a0.re - m10.im * a0.im + (m11.re * a1.re - m11.im * a1.im)
      next[high * 2 + 1] = m10.re * a0.im + m10.im * a0.re + (m11.re * a1.im + m11.im * a1.re)
    }
    return new QuantumState(this.qubits, next)
  }

  /** Mede um qubit: sorteia o resultado e colapsa o estado. */
  measure(qubit: number, random: Random): MeasurementResult {
    const probabilityOne = this.probabilityOfOne(qubit)
    const outcome = random() < probabilityOne ? 1 : 0
    const keptProbability = outcome === 1 ? probabilityOne : 1 - probabilityOne
    const scale = 1 / Math.sqrt(keptProbability)
    const bit = 1 << qubit

    const next = new Float64Array(this.#amplitudes.length)
    for (let index = 0; index < this.dimension; index++) {
      if (((index & bit) !== 0 ? 1 : 0) !== outcome) continue
      next[index * 2] = (this.#amplitudes[index * 2] ?? 0) * scale
      next[index * 2 + 1] = (this.#amplitudes[index * 2 + 1] ?? 0) * scale
    }
    return { outcome, state: new QuantumState(this.qubits, next) }
  }

  /** Sorteia um índice da base segundo as probabilidades, sem alterar o estado. */
  sample(random: Random): number {
    const target = random()
    let cumulative = 0
    for (let index = 0; index < this.dimension; index++) {
      cumulative += this.probability(index)
      if (target < cumulative) return index
    }
    return this.dimension - 1
  }

  #assertQubit(qubit: number): void {
    if (!Number.isInteger(qubit) || qubit < 0 || qubit >= this.qubits) {
      throw new RangeError(
        `Qubit inexistente: ${String(qubit)} (o estado tem ${String(this.qubits)}).`,
      )
    }
  }

  #assertIndex(index: number): void {
    if (!Number.isInteger(index) || index < 0 || index >= this.dimension) {
      throw new RangeError(`Índice fora da base: ${String(index)}.`)
    }
  }
}
