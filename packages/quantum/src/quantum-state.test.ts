import { describe, expect, it } from 'vitest'
import { H, QuantumState, S, X, Z, createRng, rotationY } from './index'

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0)

describe('QuantumState', () => {
  it('começa em |00> com probabilidade total 1', () => {
    const state = QuantumState.basis(2)
    expect(state.probabilities()).toEqual([1, 0, 0, 0])
  })

  it('a porta X inverte o qubit', () => {
    const state = QuantumState.basis(1).applyGate(X, 0)
    expect(state.probability(1)).toBeCloseTo(1)
  })

  it('a porta H cria superposição igual', () => {
    const state = QuantumState.basis(1).applyGate(H, 0)
    expect(state.probabilities()[0]).toBeCloseTo(0.5)
    expect(state.probabilities()[1]).toBeCloseTo(0.5)
  })

  it('H·Z·H equivale a X', () => {
    const state = QuantumState.basis(1).applyGate(H, 0).applyGate(Z, 0).applyGate(H, 0)
    expect(state.probability(1)).toBeCloseTo(1)
  })

  it('S aplicada duas vezes equivale a Z', () => {
    const viaS = QuantumState.basis(1).applyGate(H, 0).applyGate(S, 0).applyGate(S, 0)
    const viaZ = QuantumState.basis(1).applyGate(H, 0).applyGate(Z, 0)
    expect(viaS.amplitude(1).re).toBeCloseTo(viaZ.amplitude(1).re)
    expect(viaS.amplitude(1).im).toBeCloseTo(viaZ.amplitude(1).im)
  })

  it('a rotação de π em Y leva |0> a |1>', () => {
    const state = QuantumState.basis(1).applyGate(rotationY(Math.PI), 0)
    expect(state.probability(1)).toBeCloseTo(1)
  })

  it('prepara o estado de Bell com H e CNOT', () => {
    const bell = QuantumState.basis(2).applyGate(H, 0).applyGate(X, 1, [0])
    const [p00, p01, p10, p11] = bell.probabilities()
    expect(p00).toBeCloseTo(0.5)
    expect(p01).toBeCloseTo(0)
    expect(p10).toBeCloseTo(0)
    expect(p11).toBeCloseTo(0.5)
  })

  it('preserva a norma depois de várias portas', () => {
    const state = QuantumState.basis(3)
      .applyGate(H, 0)
      .applyGate(rotationY(0.7), 1)
      .applyGate(X, 2, [0, 1])
      .applyGate(S, 1)
    expect(sum(state.probabilities())).toBeCloseTo(1)
  })

  it('rejeita qubits inexistentes e controle igual ao alvo', () => {
    const state = QuantumState.basis(2)
    expect(() => state.applyGate(X, 2)).toThrow(RangeError)
    expect(() => state.applyGate(X, 0, [0])).toThrow(RangeError)
  })
})

describe('medição', () => {
  it('colapsa e renormaliza o estado', () => {
    const state = QuantumState.basis(1).applyGate(H, 0)
    const { outcome, state: collapsed } = state.measure(0, createRng(7))
    expect(collapsed.probability(outcome)).toBeCloseTo(1)
    expect(sum(collapsed.probabilities())).toBeCloseTo(1)
  })

  it('mostra a correlação do estado de Bell em qualquer semente', () => {
    const bell = QuantumState.basis(2).applyGate(H, 0).applyGate(X, 1, [0])
    for (let seed = 0; seed < 25; seed++) {
      const random = createRng(seed)
      const first = bell.measure(0, random)
      const second = first.state.measure(1, random)
      expect(second.outcome).toBe(first.outcome)
    }
  })

  it('é reproduzível com a mesma semente', () => {
    const state = QuantumState.basis(1).applyGate(H, 0)
    const first = state.measure(0, createRng(42)).outcome
    const second = state.measure(0, createRng(42)).outcome
    expect(second).toBe(first)
  })

  it('sorteia índices respeitando as probabilidades', () => {
    const state = QuantumState.basis(1).applyGate(H, 0)
    const random = createRng(1)
    const ones = Array.from({ length: 2000 }, () => state.sample(random)).filter(
      (index) => index === 1,
    ).length
    expect(ones / 2000).toBeGreaterThan(0.45)
    expect(ones / 2000).toBeLessThan(0.55)
  })
})
