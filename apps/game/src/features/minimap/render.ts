import type { WorldMap } from '@ondara/content'

/** Cor de cada tile no minimapa, na ordem dos ids (0 = grama, 1 = árvore...). */
export const TILE_COLORS: readonly string[] = [
  '#2f6b3a', // 0 grama
  '#173f27', // 1 árvore
  '#2b5fb8', // 2 água
  '#b59a63', // 3 caminho
  '#8a6a4a', // 4 piso
  '#3a3350', // 5 parede
  '#5b3a22', // 6 estante
  '#8a2f4a', // 7 tapete
  '#a8452f', // 8 telhado
  '#d8c9a8', // 9 parede de casa
  '#e0b04a', // 10 porta
  '#c9c2ff', // 11 cama
  '#6b4a2e', // 12 mesa
  '#1f2b2b', // 13 quadro
  '#9a7bff', // 14 caixa
  '#7a7f8c', // 15 máquina
  '#e86fae', // 16 flor
  '#8a6a3a', // 17 cerca
  '#e3d08a', // 18 areia
  '#7a5a35', // 19 doca
  '#c9a15a', // 20 placa
  '#6c8fb0', // 21 poço
  '#2a7a45', // 22 arbusto
  '#ffe08a', // 23 poste
  '#b8432f', // 24 plantação
  '#5a3d2a', // 25 terra
]

type Grid = Pick<WorldMap, 'width' | 'height' | 'tiles'>

/** Quantos pixels cada tile ocupa para o mapa caber na caixa `maxWidth` x `maxHeight`. */
export function minimapScale(map: Grid, maxWidth: number, maxHeight: number): number {
  return Math.max(
    2,
    Math.min(8, Math.floor(Math.min(maxWidth / map.width, maxHeight / map.height))),
  )
}

/** Desenha o mapa inteiro, um quadradinho de cor por tile. */
export function drawMap(context: CanvasRenderingContext2D, map: Grid, scale: number): void {
  map.tiles.forEach((id, index) => {
    context.fillStyle = TILE_COLORS[id] ?? '#000'
    context.fillRect(
      (index % map.width) * scale,
      Math.floor(index / map.width) * scale,
      scale,
      scale,
    )
  })
}
