/** Nomes dos tiles do tileset provisório. Os valores numéricos vêm dos dados do mapa. */
export const Tile = {
  Grass: 0,
  Tree: 1,
  Water: 2,
  Path: 3,
} as const

/** Id de tile vindo dos dados do mapa. Os nomes conhecidos estão em `Tile`. */
export type TileId = number

export interface TileMap {
  readonly width: number
  readonly height: number
  /** Tiles em ordem de linha, de cima para baixo. Tamanho: width * height. */
  readonly tiles: readonly TileId[]
}

const SOLID: ReadonlySet<TileId> = new Set<TileId>([Tile.Tree, Tile.Water])

export function tileAt(map: TileMap, x: number, y: number): TileId | undefined {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return undefined
  return map.tiles[y * map.width + x]
}

/** Fora do mapa também conta como bloqueado. */
export function isSolid(map: TileMap, x: number, y: number): boolean {
  const tile = tileAt(map, x, y)
  return tile === undefined || SOLID.has(tile)
}
