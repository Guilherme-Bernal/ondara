import { createRng } from '@ondara/quantum'
import { describe, expect, it } from 'vitest'

import { chanceOfEnough, harvestPair, lookAtTomato, RIPE_CHANCE, ripeCount } from './garden'

describe('horta', () => {
  it('olhar um tomate dá os dois canteiros em partes parecidas', () => {
    let right = 0
    const random = createRng(11)
    for (let i = 0; i < 4000; i++) right += lookAtTomato(random)
    expect(right).toBeGreaterThan(1800)
    expect(right).toBeLessThan(2200)
  })

  it('na fileira gêmea os dois tomates caem sempre no mesmo canteiro', () => {
    const random = createRng(5)
    for (let i = 0; i < 200; i++) expect(harvestPair('gemea', random).same).toBe(true)
  })

  it('na fileira comum os tomates concordam em cerca de metade das vezes', () => {
    const random = createRng(9)
    let same = 0
    for (let i = 0; i < 4000; i++) if (harvestPair('comum', random).same) same++
    expect(same).toBeGreaterThan(1800)
    expect(same).toBeLessThan(2200)
  })

  it('a fileira gêmea ainda dá os dois canteiros', () => {
    const random = createRng(2)
    const beds = new Set<number>()
    for (let i = 0; i < 60; i++) beds.add(harvestPair('gemea', random).first)
    expect(beds).toEqual(new Set([0, 1]))
  })

  it('a contagem de tomates no ponto segue a chance', () => {
    const random = createRng(4)
    let ripe = 0
    for (let i = 0; i < 1000; i++) ripe += ripeCount(4, random)
    expect(ripe / 4000).toBeGreaterThan(RIPE_CHANCE - 0.03)
    expect(ripe / 4000).toBeLessThan(RIPE_CHANCE + 0.03)
  })

  it('as chances de ter ao menos 3 no ponto', () => {
    expect(chanceOfEnough(3, 3)).toBeCloseTo(0.421875, 6)
    expect(chanceOfEnough(4, 3)).toBeCloseTo(0.73828125, 6)
    expect(chanceOfEnough(5, 3)).toBeCloseTo(0.896484375, 6)
    expect(chanceOfEnough(6, 3)).toBeGreaterThan(0.96)
    expect(chanceOfEnough(8, 3)).toBeGreaterThan(0.99)
  })
})
