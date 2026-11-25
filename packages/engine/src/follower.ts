import type { Vec2 } from './movement'

/** Distância mínima, em tiles, para registrar um novo ponto do caminho do herói. */
const MIN_STEP = 0.01
/** Quantos pontos do caminho o seguidor avança por passo (um pouco mais rápido que o herói). */
const CATCH_UP = 1.15

/**
 * Faz um personagem seguir o herói pelo mesmo caminho que ele fez, a `gap` pontos
 * de distância. Como segue o rastro, nunca atravessa paredes que o herói não atravessou.
 */
export class Follower {
  private trail: Vec2[]
  private index = 0
  private moved = false
  private delta: Vec2 = { x: 0, y: 0 }

  constructor(
    start: Vec2,
    private readonly gap = 12,
    private readonly maxLength = 600,
  ) {
    this.trail = [start]
  }

  /** Registra a posição do herói (uma vez por passo de simulação). */
  record(position: Vec2): void {
    const last = this.trail.at(-1)
    if (last && Math.hypot(position.x - last.x, position.y - last.y) < MIN_STEP) return
    this.trail.push(position)
  }

  /** Avança o seguidor ao longo do rastro. */
  step(): void {
    const before = this.position
    const target = Math.max(0, this.trail.length - 1 - this.gap)
    this.moved = this.index < target
    if (this.moved) this.index = Math.min(target, this.index + CATCH_UP)
    const after = this.position
    this.delta = { x: after.x - before.x, y: after.y - before.y }
    const drop = Math.floor(this.index)
    if (this.trail.length > this.maxLength && drop > 0) {
      this.trail.splice(0, drop)
      this.index -= drop
    }
  }

  get position(): Vec2 {
    const from = Math.floor(this.index)
    const a = this.trail.at(from) ?? { x: 0, y: 0 }
    const b = this.trail.at(from + 1) ?? a
    const t = this.index - from
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
  }

  /** Verdadeiro enquanto o seguidor está andando. */
  get moving(): boolean {
    return this.moved
  }

  /** Quanto ele andou no último passo (serve para saber para onde olha). */
  get direction(): Vec2 {
    return this.delta
  }
}
