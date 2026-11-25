import { isSolid, type TileMap } from './tile-map'

export interface Vec2 {
  readonly x: number
  readonly y: number
}

/** Metade do lado da caixa de colisão do personagem, em tiles. */
const HALF = 0.3

function collides(map: TileMap, x: number, y: number): boolean {
  return (
    isSolid(map, Math.floor(x - HALF), Math.floor(y - HALF)) ||
    isSolid(map, Math.floor(x + HALF), Math.floor(y - HALF)) ||
    isSolid(map, Math.floor(x - HALF), Math.floor(y + HALF)) ||
    isSolid(map, Math.floor(x + HALF), Math.floor(y + HALF))
  )
}

/**
 * Move o personagem por `speed` tiles/s durante `dt` segundos, com colisão
 * resolvida por eixo para que ele deslize nas paredes.
 */
export function move(
  map: TileMap,
  position: Vec2,
  direction: Vec2,
  speed: number,
  dt: number,
): Vec2 {
  let { x, y } = position
  const nextX = x + direction.x * speed * dt
  if (!collides(map, nextX, y)) x = nextX
  const nextY = y + direction.y * speed * dt
  if (!collides(map, x, nextY)) y = nextY
  return { x, y }
}
