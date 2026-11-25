import { isSolid, type TileMap } from './tile-map'

export interface Vec2 {
  readonly x: number
  readonly y: number
}

/** Metade do lado da caixa de colisão do personagem, em tiles. */
const HALF = 0.3

/** Metade do lado da caixa de colisão de um NPC, em tiles. */
const BLOCKER_HALF = 0.4

function hitsBlocker(blockers: readonly Vec2[], x: number, y: number): boolean {
  return blockers.some(
    (b) => Math.abs(b.x - x) < HALF + BLOCKER_HALF && Math.abs(b.y - y) < HALF + BLOCKER_HALF,
  )
}

function collides(map: TileMap, blockers: readonly Vec2[], x: number, y: number): boolean {
  return (
    hitsBlocker(blockers, x, y) ||
    isSolid(map, Math.floor(x - HALF), Math.floor(y - HALF)) ||
    isSolid(map, Math.floor(x + HALF), Math.floor(y - HALF)) ||
    isSolid(map, Math.floor(x - HALF), Math.floor(y + HALF)) ||
    isSolid(map, Math.floor(x + HALF), Math.floor(y + HALF))
  )
}

/**
 * Move o personagem por `speed` tiles/s durante `dt` segundos, com colisão
 * resolvida por eixo para que ele deslize nas paredes. `blockers` são pontos
 * (centros de NPCs) que também bloqueiam o caminho.
 */
export function move(
  map: TileMap,
  position: Vec2,
  direction: Vec2,
  speed: number,
  dt: number,
  blockers: readonly Vec2[] = [],
): Vec2 {
  let { x, y } = position
  const nextX = x + direction.x * speed * dt
  if (!collides(map, blockers, nextX, y)) x = nextX
  const nextY = y + direction.y * speed * dt
  if (!collides(map, blockers, x, nextY)) y = nextY
  return { x, y }
}
