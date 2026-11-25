import { createRng } from '@ondara/quantum'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { useJournalStore } from '../../journal/stores/journal'
import { LEVELS } from '../levels'
import { useLabStore } from './lab'

describe('useLabStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('abre na primeira fase, com o Ket dormindo', () => {
    const lab = useLabStore()
    lab.open()
    expect(lab.isOpen).toBe(true)
    expect(lab.level?.id).toBe('acordar')
    expect(lab.state.probabilityOfOne(0)).toBe(0)
    expect(lab.goalMet).toBe(false)
  })

  it('só aceita as portas da fase', () => {
    const lab = useLabStore()
    lab.open()
    lab.apply('H')
    expect(lab.applied).toEqual([])
    lab.apply('X')
    expect(lab.applied).toEqual(['X'])
    expect(lab.goalMet).toBe(true)
    lab.undo()
    expect(lab.applied).toEqual([])
  })

  it('abrir sem cumprir o objetivo não conclui, e proceed recomeça a fase', () => {
    const lab = useLabStore()
    lab.open()
    lab.openBox(createRng(1))
    expect(lab.opening?.success).toBe(false)
    expect(lab.completed).toEqual([])
    lab.proceed()
    expect(lab.opening).toBeUndefined()
    expect(lab.level?.id).toBe('acordar')
  })

  it('a medição é sorteada, mas segue as chances do estado', () => {
    const lab = useLabStore()
    lab.open()
    lab.apply('X')
    lab.openBox(createRng(7))
    expect(lab.opening).toMatchObject({ outcome: 1, ones: 20, success: true })
  })

  it('percorre todas as fases, ganha as cartas e fecha no fim', () => {
    const lab = useLabStore()
    const journal = useJournalStore()
    lab.open()
    for (const level of LEVELS) {
      expect(lab.level?.id).toBe(level.id)
      for (const name of level.solution) lab.apply(name)
      expect(lab.goalMet).toBe(true)
      lab.openBox(createRng(3))
      expect(lab.opening?.success).toBe(true)
      lab.proceed()
    }
    expect(lab.isOpen).toBe(false)
    expect(lab.allDone).toBe(true)
    expect(journal.has('superposicao')).toBe(true)
    expect(journal.has('interferencia')).toBe(true)
    expect(journal.has('ket')).toBe(true)
  })

  it('fases futuras ficam trancadas até concluir as anteriores', () => {
    const lab = useLabStore()
    lab.open()
    expect(lab.isUnlocked(0)).toBe(true)
    expect(lab.isUnlocked(1)).toBe(false)
    lab.select(2)
    expect(lab.level?.id).toBe('acordar')
  })

  it('na fase meio a meio, 20 caixas idênticas dão cerca de metade de uns', () => {
    const lab = useLabStore()
    lab.open()
    lab.apply('X')
    lab.openBox(createRng(1))
    lab.proceed()
    lab.apply('H')
    lab.openBox(createRng(42))
    const ones = lab.opening?.ones ?? 0
    expect(ones).toBeGreaterThan(3)
    expect(ones).toBeLessThan(17)
  })
})
