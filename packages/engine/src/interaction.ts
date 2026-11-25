import type { Vec2 } from './movement'

export interface Npc {
  readonly id: string
  /** Posição do centro do NPC, em tiles. */
  readonly x: number
  readonly y: number
  /** Aparência do NPC, quando não for a padrão. */
  readonly sprite?: string
  /** Falso para algo que só se examina (não aparece e não bloqueia). Padrão: verdadeiro. */
  readonly visible?: boolean
}

/** Uma zona retangular do mapa (canto superior esquerdo e tamanho, em tiles). */
export interface Zone {
  readonly id: string
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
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

/** Zona que contém a posição, se houver. */
export function zoneAt(position: Vec2, zones: readonly Zone[]): Zone | undefined {
  return zones.find(
    (zone) =>
      position.x >= zone.x &&
      position.x < zone.x + zone.width &&
      position.y >= zone.y &&
      position.y < zone.y + zone.height,
  )
}
