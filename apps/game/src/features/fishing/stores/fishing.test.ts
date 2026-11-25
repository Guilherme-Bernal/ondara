import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import { LEVELS } from '../levels'
import { useFishingStore } from './fishing'

type Fishing = ReturnType<typeof useFishingStore>

/** Sorteio fixo: período 3 s (0,5 → 2,4+0,6) e começo exato no pico (t = 0). */
const fixed = (): number => 0.5
/** Faz o tempo da rodada cair no pico da onda. */
function atPeak(fishing: Fishing): void {
  fishing.t = Math.round(fishing.t / fishing.period) * fishing.period
}
/** Leva o tempo ao vale (peixe longe). */
function atValley(fishing: Fishing): void {
  fishing.t = (Math.round(fishing.t / fishing.period) + 0.5) * fishing.period
}

function winPhase(fishing: Fishing): void {
  fishing.setPhase(0, 180)
  fishing.lock()
  fishing.setPhase(0, 0)
  fishing.lock()
}

function winTiming(fishing: Fishing): void {
  while (!fishing.levelDone) {
    atPeak(fishing)
    fishing.pull()
  }
}

function winThree(fishing: Fishing): void {
  fishing.setPhase(0, 120)
  fishing.setPhase(1, 240)
  fishing.lock()
  fishing.setPhase(0, 0)
  fishing.setPhase(1, 0)
  fishing.lock()
}

describe('useFishingStore', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('abre na primeira etapa, com a fase fora dos alvos', () => {
    const fishing = useFishingStore()
    fishing.setRandom(fixed)
    fishing.open()
    expect(fishing.level?.id).toBe('ondas-somam')
    expect(fishing.phases).toEqual([90])
    expect(fishing.goalAmplitude).toBe(0)
  })

  it('duas ondas: recusa soma errada, aceita 0% e depois 100%, e paga com a carta', () => {
    const fishing = useFishingStore()
    fishing.setRandom(fixed)
    fishing.open()
    fishing.lock()
    expect(fishing.tone).toBe('bad')
    fishing.setPhase(0, 180)
    expect(fishing.amplitude).toBe(0)
    fishing.lock()
    expect(fishing.targetIndex).toBe(1)
    expect(fishing.levelDone).toBe(false)
    fishing.setPhase(0, 0)
    fishing.lock()
    expect(fishing.levelDone).toBe(true)
    expect(fishing.earned).toBe(3)
    expect(useWalletStore().quantas).toBe(3)
    expect(useJournalStore().has('experimento-de-young')).toBe(true)
  })

  it('o ângulo é limitado e arredondado de 5 em 5', () => {
    const fishing = useFishingStore()
    fishing.setRandom(fixed)
    fishing.open()
    fishing.setPhase(0, 999)
    expect(fishing.phases[0]).toBe(360)
    fishing.setPhase(0, 47)
    expect(fishing.phases[0]).toBe(45)
    fishing.setPhase(3, 10)
    expect(fishing.phases).toEqual([45])
  })

  it('hora certa: puxar fora de hora espanta o peixe e só volta depois do descanso', () => {
    const fishing = useFishingStore()
    fishing.setRandom(fixed)
    fishing.open()
    winPhase(fishing)
    fishing.next()
    expect(fishing.level?.id).toBe('hora-certa')
    atValley(fishing)
    fishing.pull()
    expect(fishing.misses).toBe(1)
    expect(fishing.cooldown).toBeGreaterThan(0)
    atPeak(fishing)
    fishing.pull()
    expect(fishing.catches).toBe(0)
    fishing.advance(1.5)
    atPeak(fishing)
    fishing.pull()
    expect(fishing.catches).toBe(1)
  })

  it('hora certa: três peixes concluem e pagam 5', () => {
    const fishing = useFishingStore()
    fishing.setRandom(fixed)
    fishing.open()
    winPhase(fishing)
    fishing.next()
    winTiming(fishing)
    expect(fishing.catches).toBe(3)
    expect(fishing.earned).toBe(5)
    expect(useWalletStore().quantas).toBe(8)
  })

  it('o tempo só corre nas etapas de pesca', () => {
    const fishing = useFishingStore()
    fishing.setRandom(fixed)
    fishing.open()
    const before = fishing.t
    fishing.advance(2)
    expect(fishing.t).toBe(before)
  })

  it('três ondas: começa em 33%, aceita 0% e depois 100%', () => {
    const fishing = useFishingStore()
    fishing.setRandom(fixed)
    fishing.open()
    winPhase(fishing)
    fishing.next()
    winTiming(fishing)
    fishing.next()
    expect(fishing.level?.kind).toBe('three')
    expect(fishing.amplitude).toBe(33)
    winThree(fishing)
    expect(fishing.levelDone).toBe(true)
    expect(fishing.earned).toBe(8)
  })

  it('pescaria: cada peixe paga 1, sempre, e depois de pronta repete a rodada', () => {
    const fishing = useFishingStore()
    fishing.setRandom(fixed)
    fishing.open()
    winPhase(fishing)
    fishing.next()
    winTiming(fishing)
    fishing.next()
    winThree(fishing)
    fishing.next()
    expect(fishing.level?.id).toBe('pescaria')
    const before = useWalletStore().quantas
    winTiming(fishing)
    expect(fishing.catches).toBe(5)
    expect(fishing.done).toBe(true)
    expect(useWalletStore().quantas).toBe(before + 5 + 4)
    expect(useJournalStore().has('pescaria-de-ondas')).toBe(true)
    fishing.next()
    expect(fishing.level?.id).toBe('pescaria')
    expect(fishing.catches).toBe(0)
    const again = useWalletStore().quantas
    winTiming(fishing)
    expect(useWalletStore().quantas).toBe(again + 5)
  })

  it('guarda o progresso, abre direto na pescaria depois de tudo e um jogo novo apaga', () => {
    const fishing = useFishingStore()
    fishing.open()
    fishing.completed = LEVELS.map((level) => level.id)
    fishing.close()
    fishing.open()
    expect(fishing.level?.id).toBe('pescaria')
    fishing.select(0)
    expect(fishing.level?.id).toBe('ondas-somam')
    fishing.clearProgress()
    setActivePinia(createPinia())
    expect(useFishingStore().completed).toEqual([])
  })
})
