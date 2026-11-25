import { describe, expect, it } from 'vitest'

import {
  ask,
  isFound,
  isUseful,
  letterOf,
  optimalQuestions,
  placeValues,
  remaining,
  startSearch,
  toggled,
  valueOf,
} from './bits'
import { LEVELS } from './levels'

describe('bits', () => {
  it('lê o valor de uma fileira de bits', () => {
    expect(valueOf([1])).toBe(1)
    expect(valueOf([0, 1, 0, 1])).toBe(5)
    expect(valueOf([0, 1, 0, 0, 1, 0, 1, 1])).toBe(75)
  })

  it('os pesos das casas dobram da direita para a esquerda', () => {
    expect(placeValues(4)).toEqual([8, 4, 2, 1])
    expect(placeValues(8)).toEqual([128, 64, 32, 16, 8, 4, 2, 1])
  })

  it('troca um bit sem mudar a fileira original', () => {
    const bits = [0, 1, 0]
    expect(toggled(bits, 0)).toEqual([1, 1, 0])
    expect(toggled(bits, 1)).toEqual([0, 0, 0])
    expect(bits).toEqual([0, 1, 0])
  })

  it('K, E e T valem 75, 69 e 84', () => {
    expect(letterOf(75)).toBe('K')
    expect(letterOf(69)).toBe('E')
    expect(letterOf(84)).toBe('T')
    expect(letterOf(3)).toBe('')
  })
})

describe('jogo de perguntas', () => {
  it('uma pergunta no meio corta as possibilidades pela metade', () => {
    const start = startSearch(11)
    expect(remaining(start)).toBe(16)
    const first = ask(start, 8)
    expect(first.yes).toBe(false)
    expect(remaining(first.search)).toBe(8)
    expect(first.search.questions).toBe(1)
  })

  it('cortando sempre no meio acha qualquer número em 4 perguntas', () => {
    for (let secret = 0; secret < 16; secret++) {
      let search = startSearch(secret)
      while (!isFound(search)) {
        search = ask(search, search.lo + Math.ceil(remaining(search) / 2)).search
      }
      expect(search.lo, `secreto ${String(secret)}`).toBe(secret)
      expect(search.questions, `secreto ${String(secret)}`).toBe(optimalQuestions(search))
    }
  })

  it('uma pergunta fora do que resta não ajuda, mas conta', () => {
    const start = startSearch(3)
    expect(isUseful(start, 0)).toBe(false)
    expect(isUseful(start, 8)).toBe(true)
    const wasted = ask(start, 16)
    expect(wasted.search.lo).toBe(0)
    expect(wasted.search.hi).toBe(15)
    expect(wasted.search.questions).toBe(1)
  })
})

describe('etapas', () => {
  it('têm ids únicos e alvos que cabem nos bits', () => {
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length)
    for (const level of LEVELS) {
      for (const target of level.targets) expect(target, level.id).toBeLessThan(2 ** level.bits)
      expect(level.lesson.length, level.id).toBeGreaterThan(0)
    }
  })
})
