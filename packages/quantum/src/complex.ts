/** Número complexo imutável, usado nas matrizes das portas e na leitura de amplitudes. */
export interface Complex {
  readonly re: number
  readonly im: number
}

export const complex = (re: number, im = 0): Complex => ({ re, im })

export const add = (a: Complex, b: Complex): Complex => complex(a.re + b.re, a.im + b.im)

export const multiply = (a: Complex, b: Complex): Complex =>
  complex(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re)

/** Módulo ao quadrado, ou seja, a probabilidade quando o número é uma amplitude. */
export const magnitudeSquared = (a: Complex): number => a.re * a.re + a.im * a.im
