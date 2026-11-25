import { Tile, type TileId, type TileMap } from '@ondara/engine'

const WIDTH = 40
const HEIGHT = 30

function tileFor(x: number, y: number): TileId {
  const border = x === 0 || y === 0 || x === WIDTH - 1 || y === HEIGHT - 1
  if (border) return Tile.Tree
  if (Math.hypot(x - 28, y - 10) < 4) return Tile.Water
  if (y === 15 || x === 20) return Tile.Path
  if ((x * 7 + y * 13) % 11 === 0) return Tile.Tree
  return Tile.Grass
}

/** Mapa provisório para testar o motor. Será substituído por mapas do Tiled. */
export const demoMap: TileMap = {
  width: WIDTH,
  height: HEIGHT,
  tiles: Array.from({ length: WIDTH * HEIGHT }, (_, i) =>
    tileFor(i % WIDTH, Math.floor(i / WIDTH)),
  ),
}

export const demoSpawn = { x: 20.5, y: 15.5 }
