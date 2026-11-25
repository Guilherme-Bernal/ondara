import type { Vec2 } from './movement'

export interface Npc {
  readonly id: string
  /** Posição do centro do NPC, em tiles. */
  readonly x: number
  readonly y: number
}

/** Distância máxima, em tiles, para o herói conversar com um NPC. */
export const INTERACT_RANGE = 1.3

/** NPC mais próximo ao alcance do herói, se houver. */
export function nearestNpc(
  position: Vec2,
  npcs: readonly Npc[],
  range = INTERACT_RANGE,
): Npc | undefined {
  let best: Npc | undefined
  let bestDistance = range
  for (const npc of npcs) {
    const distance = Math.hypot(npc.x - position.x, npc.y - position.y)
    if (distance <= bestDistance) {
      best = npc
      bestDistance = distance
    }
  }
  return best
}
