/** Lado de um tile em pixels de textura. */
export const TILE_SIZE = 16

export interface UvRect {
  readonly u0: number
  readonly v0: number
  readonly u1: number
  readonly v1: number
}

/**
 * Retângulo UV de um tile em um atlas de `columns` x `rows` células. O índice
 * conta da esquerda para a direita e de cima para baixo (como no Tiled).
 * Um recuo mínimo evita que pixels vizinhos vazem na borda.
 */
export function uvRect(index: number, columns: number, rows: number): UvRect {
  const col = index % columns
  const row = Math.floor(index / columns)
  const inset = 0.01 / (columns * TILE_SIZE)
  return {
    u0: col / columns + inset,
    u1: (col + 1) / columns - inset,
    v0: 1 - (row + 1) / rows + inset,
    v1: 1 - row / rows - inset,
  }
}
