import { complex, type Complex } from './complex'

/** Matriz 2x2 em ordem de linha: [[a, b], [c, d]] vira [a, b, c, d]. */
export type Gate = readonly [Complex, Complex, Complex, Complex]

const SQRT1_2 = Math.SQRT1_2
const cis = (theta: number): Complex => complex(Math.cos(theta), Math.sin(theta))

const diagonal = (first: Complex, second: Complex): Gate => [first, complex(0), complex(0), second]

export const I: Gate = diagonal(complex(1), complex(1))
export const X: Gate = [complex(0), complex(1), complex(1), complex(0)]
export const Y: Gate = [complex(0), complex(0, -1), complex(0, 1), complex(0)]
export const Z: Gate = diagonal(complex(1), complex(-1))
export const H: Gate = [complex(SQRT1_2), complex(SQRT1_2), complex(SQRT1_2), complex(-SQRT1_2)]
export const S: Gate = diagonal(complex(1), complex(0, 1))
export const T: Gate = diagonal(complex(1), cis(Math.PI / 4))

/** Fase relativa: leva |1> a e^(i·theta)|1>. */
export const phase = (theta: number): Gate => diagonal(complex(1), cis(theta))

/** Rotação de `theta` radianos em torno do eixo X da esfera de Bloch. */
export const rotationX = (theta: number): Gate => {
  const cos = Math.cos(theta / 2)
  const sin = Math.sin(theta / 2)
  return [complex(cos), complex(0, -sin), complex(0, -sin), complex(cos)]
}

/** Rotação de `theta` radianos em torno do eixo Y da esfera de Bloch. */
export const rotationY = (theta: number): Gate => {
  const cos = Math.cos(theta / 2)
  const sin = Math.sin(theta / 2)
  return [complex(cos), complex(-sin), complex(sin), complex(cos)]
}

/** Rotação de `theta` radianos em torno do eixo Z da esfera de Bloch. */
export const rotationZ = (theta: number): Gate => diagonal(cis(-theta / 2), cis(theta / 2))
