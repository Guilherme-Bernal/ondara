/**
 * O Ket em pixel art. Cada linha é só a metade esquerda (7 colunas); o desenho é
 * espelhado, então fica sempre simétrico. Legenda: k contorno, o pelo, e olho
 * aberto, p focinho, . vazio.
 */
const AWAKE_HALF = [
  '..kk...',
  '.kook..',
  '.kooooo',
  '.kooooo',
  '.kooeoo',
  '.kooeoo',
  '.kooopp',
  '.kooooo',
  '..koooo',
  '..kkkkk',
]

const ASLEEP_HALF = [
  '.......',
  '..kk...',
  '.kook..',
  '.kooooo',
  '.kokkoo',
  '.kooopp',
  '.kooooo',
  'kkooooo',
  'koooooo',
  'kkkkkkk',
]

export interface Pixel {
  readonly x: number
  readonly y: number
  readonly kind: string
}

export const SPRITE_WIDTH = 14
export const SPRITE_HEIGHT = 10

function expand(half: readonly string[]): Pixel[] {
  const pixels: Pixel[] = []
  half.forEach((row, y) => {
    const full = row + row.split('').reverse().join('')
    full.split('').forEach((kind, x) => {
      if (kind !== '.') pixels.push({ x, y, kind })
    })
  })
  return pixels
}

export const AWAKE = expand(AWAKE_HALF)
export const ASLEEP = expand(ASLEEP_HALF)
export const SPRITE_ROWS = { awake: AWAKE_HALF, asleep: ASLEEP_HALF } as const
