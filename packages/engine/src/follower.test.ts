import { describe, expect, it } from 'vitest'

import { Follower } from './follower'

/** Anda com o herói em linha reta, `steps` passos de 0,05 tile, e atualiza o seguidor. */
function walk(follower: Follower, from: number, steps: number): number {
  let x = from
  for (let i = 0; i < steps; i++) {
    x += 0.05
    follower.record({ x, y: 0 })
    follower.step()
  }
  return x
}

describe('Follower', () => {
  it('fica parado enquanto o herói não saiu do lugar', () => {
    const follower = new Follower({ x: 5, y: 5 })
    follower.step()
    expect(follower.position).toEqual({ x: 5, y: 5 })
    expect(follower.moving).toBe(false)
  })

  it('segue atrás do herói, pelo mesmo caminho', () => {
    const follower = new Follower({ x: 0, y: 0 })
    const hero = walk(follower, 0, 100)
    expect(follower.position.x).toBeLessThan(hero)
    expect(follower.position.x).toBeGreaterThan(hero - 1.5)
    expect(follower.position.y).toBe(0)
    expect(follower.moving).toBe(true)
    expect(follower.direction.x).toBeGreaterThan(0)
  })

  it('alcança o ponto de descanso quando o herói para, sem encostar nele', () => {
    const follower = new Follower({ x: 0, y: 0 })
    const hero = walk(follower, 0, 100)
    for (let i = 0; i < 120; i++) follower.step()
    expect(follower.moving).toBe(false)
    const gap = hero - follower.position.x
    expect(gap).toBeGreaterThan(0.3)
    expect(gap).toBeLessThan(1.1)
  })

  it('não cresce sem limite', () => {
    const follower = new Follower({ x: 0, y: 0 }, 12, 100)
    const hero = walk(follower, 0, 2000)
    expect(follower.position.x).toBeLessThan(hero)
    expect(follower.position.x).toBeGreaterThan(hero - 1.5)
  })
})
