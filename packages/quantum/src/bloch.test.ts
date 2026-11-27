import { describe, expect, it } from 'vitest'

import { blochLength, blochVector } from './bloch'
import { H, S, T, X, Z } from './gates'
import { QuantumState } from './state'

const near = (value: number, expected: number): void => {
  expect(value).toBeCloseTo(expected, 9)
}

describe('vetor de Bloch', () => {
  it('|0> aponta para cima e |1> para baixo', () => {
    const zero = blochVector(QuantumState.basis(1), 0)
    near(zero.z, 1)
    near(zero.x, 0)
    const one = blochVector(QuantumState.basis(1).applyGate(X, 0), 0)
    near(one.z, -1)
  })

  it('H leva ao eixo x e S gira para o eixo y (fase)', () => {
    const plus = QuantumState.basis(1).applyGate(H, 0)
    const v = blochVector(plus, 0)
    near(v.x, 1)
    near(v.z, 0)
    const plusI = blochVector(plus.applyGate(S, 0), 0)
    near(plusI.y, 1)
    near(plusI.x, 0)
    const minus = blochVector(plus.applyGate(Z, 0), 0)
    near(minus.x, -1)
  })

  it('T gira 45 graus em torno do eixo vertical', () => {
    const v = blochVector(QuantumState.basis(1).applyGate(H, 0).applyGate(T, 0), 0)
    near(v.x, Math.SQRT1_2)
    near(v.y, Math.SQRT1_2)
  })

  it('estados puros de um qubit têm comprimento 1', () => {
    const state = QuantumState.basis(1).applyGate(H, 0).applyGate(T, 0).applyGate(H, 0)
    near(blochLength(blochVector(state, 0)), 1)
  })

  it('em um estado de Bell os dois vetores encolhem até o centro', () => {
    const bell = QuantumState.basis(2).applyGate(H, 0).applyGate(X, 1, [0])
    near(blochLength(blochVector(bell, 0)), 0)
    near(blochLength(blochVector(bell, 1)), 0)
  })

  it('sem emaranhamento cada qubit de um par continua inteiro', () => {
    const product = QuantumState.basis(2).applyGate(X, 1).applyGate(H, 0)
    near(blochVector(product, 1).z, -1)
    near(blochVector(product, 0).x, 1)
  })
})
