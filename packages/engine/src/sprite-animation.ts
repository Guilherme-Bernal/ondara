import type { Vec2 } from './movement'

export type Facing = 'down' | 'up' | 'left' | 'right'

/** Linha de cada direção na folha de sprites. */
export const FACING_ROW: Record<Facing, number> = { down: 0, up: 1, left: 2, right: 3 }

/** Colunas da folha: 0 parado, 1 e 2 passos. */
export const SPRITE_COLUMNS = 3
export const SPRITE_ROWS = 4

const WALK_CYCLE = [1, 0, 2, 0] as const
const WALK_FPS = 8

/** Direção em que o personagem olha. Parado, mantém a anterior. */
export function facingFrom(direction: Vec2, previous: Facing): Facing {
  if (direction.x === 0 && direction.y === 0) return previous
  if (Math.abs(direction.x) > Math.abs(direction.y)) return direction.x > 0 ? 'right' : 'left'
  return direction.y > 0 ? 'down' : 'up'
}

/** Coluna da folha de sprites para o tempo decorrido de caminhada. */
export function walkFrame(elapsedSeconds: number, moving: boolean): number {
  if (!moving) return 0
  const step = Math.floor(elapsedSeconds * WALK_FPS) % WALK_CYCLE.length
  return WALK_CYCLE[step] ?? 0
}
