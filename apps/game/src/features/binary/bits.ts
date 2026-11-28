/** Valor de uma fileira de bits, do mais pesado (esquerda) ao menos pesado (direita). */
export function valueOf(bits: readonly number[]): number {
  return bits.reduce((total, bit) => total * 2 + bit, 0)
}

/** O peso de cada casa: para 4 bits, 8 4 2 1. */
export function placeValues(count: number): number[] {
  return Array.from({ length: count }, (_, index) => 2 ** (count - 1 - index))
}

/** Cópia da fileira com o bit `index` trocado (0 vira 1 e 1 vira 0). */
export function toggled(bits: readonly number[], index: number): number[] {
  return bits.map((bit, i) => (i === index ? 1 - bit : bit))
}

/** A letra (ASCII) que um valor representa, ou vazio se não for uma letra ou sinal imprimível. */
export function letterOf(value: number): string {
  return value >= 33 && value <= 126 ? String.fromCharCode(value) : ''
}
