import { createRng } from '@ondara/quantum'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { useJournalStore } from '../../journal/stores/journal'
import { LEVELS } from '../levels'
import { useLabStore } from './lab'

type Store = ReturnType<typeof useLabStore>

function skipIntro(lab: Store): void {
  while (lab.introPage >= 0) lab.proceed()
}

/** Joga a solução da fase atual usando só a interface do jogador (portas e qubit escolhido). */
function solve(lab: Store): void {
  const level = lab.level
  if (!level) throw new Error('sem fase')
  for (const step of level.solution) {
    lab.selectQubit(step.target)
    lab.apply(step.gate)
  }
}

describe('laboratório do Ket (store)', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('abre na primeira fase com a explicação, e nada vale até lê-la', () => {
    const lab = useLabStore()
    lab.open()
    expect(lab.isOpen).toBe(true)
    expect(lab.levelIndex).toBe(0)
    expect(lab.introPage).toBe(0)
    lab.apply('X')
    expect(lab.applied).toHaveLength(0)
    lab.openBox()
    expect(lab.opening).toBeUndefined()
    skipIntro(lab)
    lab.apply('X')
    expect(lab.applied).toHaveLength(1)
  })

  it('só aceita portas da fase e respeita o limite de passos', () => {
    const lab = useLabStore()
    lab.open()
    skipIntro(lab)
    lab.apply('H')
    expect(lab.applied).toHaveLength(0)
    lab.apply('CNOT')
    expect(lab.applied).toHaveLength(0)
    const max = lab.level?.maxSteps ?? 0
    for (let i = 0; i < max + 3; i++) lab.apply('X')
    expect(lab.applied).toHaveLength(max)
    expect(lab.full).toBe(true)
    lab.undo()
    expect(lab.full).toBe(false)
  })

  it('apertar portas ao acaso não conclui a fase, e abrir a caixa errada recomeça', () => {
    const lab = useLabStore()
    lab.open()
    skipIntro(lab)
    lab.openBox()
    expect(lab.opening?.success).toBe(false)
    expect(lab.completed).toEqual([])
    lab.proceed()
    expect(lab.opening).toBeUndefined()
    expect(lab.applied).toHaveLength(0)
    expect(lab.levelIndex).toBe(0)
  })

  it('a solução de cada fase conclui e leva à seguinte, até a carta do Ket', () => {
    const lab = useLabStore()
    const journal = useJournalStore()
    lab.setRandom(createRng(4))
    lab.open()
    for (let i = 0; i < LEVELS.length; i++) {
      expect(lab.levelIndex).toBe(i)
      skipIntro(lab)
      solve(lab)
      expect(lab.matches).toBe(true)
      lab.openBox()
      expect(lab.opening?.success).toBe(true)
      lab.proceed()
    }
    expect(lab.allDone).toBe(true)
    expect(lab.isOpen).toBe(false)
    expect(journal.has('ket')).toBe(true)
    expect(journal.has('esfera-de-bloch')).toBe(true)
    expect(journal.has('estado-de-bell')).toBe(true)
  })

  it('a medição mostra as chances na prática, e o par de Bell só dá 00 ou 11', () => {
    const lab = useLabStore()
    lab.setRandom(createRng(7))
    lab.completed = LEVELS.slice(0, -1).map((level) => level.id)
    lab.open()
    expect(lab.level?.id).toBe('emaranhar')
    skipIntro(lab)
    solve(lab)
    lab.openBox()
    const counts = lab.opening?.counts ?? []
    expect(counts).toHaveLength(4)
    expect(counts.reduce((a, b) => a + b, 0)).toBe(lab.opening?.samples)
    expect(counts.at(1)).toBe(0)
    expect(counts.at(2)).toBe(0)
    expect((counts.at(0) ?? 0) + (counts.at(3) ?? 0)).toBe(20)
  })

  it('só destrava a fase seguinte depois de concluir a atual', () => {
    const lab = useLabStore()
    expect(lab.isUnlocked(0)).toBe(true)
    expect(lab.isUnlocked(1)).toBe(false)
    lab.open()
    lab.select(3)
    expect(lab.levelIndex).toBe(0)
    lab.completed = ['acordar']
    lab.select(1)
    expect(lab.levelIndex).toBe(1)
  })

  it('com 2 qubits a porta vai para o qubit escolhido, e a CNOT usa o outro como controle', () => {
    const lab = useLabStore()
    lab.completed = LEVELS.slice(0, 5).map((level) => level.id)
    lab.open()
    expect(lab.level?.id).toBe('par')
    skipIntro(lab)
    lab.selectQubit(1)
    lab.apply('X')
    expect(lab.applied.at(0)).toEqual({ gate: 'X', target: 1 })
    lab.selectQubit(0)
    lab.apply('CNOT')
    expect(lab.applied.at(1)).toEqual({ gate: 'CNOT', target: 0 })
    expect(lab.state.probability(3)).toBeCloseTo(1, 9)
  })

  it('a explicação pode ser reaberta e limpar o progresso zera tudo', () => {
    const lab = useLabStore()
    lab.open()
    skipIntro(lab)
    lab.showIntro()
    expect(lab.introPage).toBe(0)
    lab.completed = ['acordar']
    lab.clearProgress()
    expect(lab.isOpen).toBe(false)
    expect(lab.completed).toEqual([])
  })
})
