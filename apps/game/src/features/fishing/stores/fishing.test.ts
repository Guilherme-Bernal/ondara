import { createRng } from '@ondara/quantum'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import { LEVELS } from '../levels'
import { frequencyHint, phaseGap } from '../sim'
import { useFishingStore } from './fishing'

const DT = 1 / 60

type Store = ReturnType<typeof useFishingStore>

/** Joga o peixe atual como um jogador atento: iguala a frequência e gira a fase. */
function playFish(fishing: Store): void {
  while (fishing.introPage >= 0) fishing.proceed()
  let cooldown = 0
  for (let frame = 0; frame < 60 * 120; frame++) {
    const sim = fishing.sim
    if (sim?.status !== 'playing') return
    cooldown -= DT
    const hint = frequencyHint(sim)
    if (hint !== 0 && cooldown <= 0) {
      fishing.tuneLine(hint)
      cooldown = 0.25
    }
    const gap = phaseGap(sim)
    fishing.advance(DT, hint !== 0 ? 0 : gap > 0.05 ? -1 : gap < -0.05 ? 1 : 0)
  }
}

/** Joga a etapa inteira, passando de peixe em peixe até concluir. */
function playLevel(fishing: Store): void {
  for (let guard = 0; guard < 30 && !fishing.levelDone; guard++) {
    playFish(fishing)
    if (!(fishing.levelDone as boolean)) fishing.proceed()
  }
}

describe('pesca (store)', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('um jogador atento conclui todas as etapas, ganha quantas e as cartas', () => {
    const fishing = useFishingStore()
    fishing.setRandom(createRng(5))
    const journal = useJournalStore()
    const wallet = useWalletStore()
    fishing.open()
    for (let i = 0; i < LEVELS.length; i++) {
      expect(fishing.levelIndex).toBe(i)
      playLevel(fishing)
      expect(fishing.levelDone).toBe(true)
      fishing.proceed()
    }
    expect(fishing.done).toBe(true)
    expect(journal.collected).toContain('experimento-de-young')
    expect(journal.collected).toContain('pescaria-de-ondas')
    // 3+5+8+4 de recompensas + 5 peixes da pescaria.
    expect(wallet.quantas).toBe(25)
  })

  it('ficar parado não pesca: o peixe escapa e dá para tentar de novo', () => {
    const fishing = useFishingStore()
    fishing.setRandom(createRng(3))
    fishing.open()
    while (fishing.introPage >= 0) fishing.proceed()
    for (let i = 0; i < 60 * 40 && fishing.view.status === 'playing'; i++) fishing.advance(DT, 0)
    expect(fishing.view.status).toBe('escaped')
    expect(fishing.catches).toBe(0)
    expect(fishing.tone).toBe('bad')
    fishing.proceed()
    expect(fishing.view.status).toBe('playing')
    expect(fishing.sim?.assist).toBe(1)
  })

  it('a pescaria final paga 1 quanta por peixe a cada rodada', () => {
    const fishing = useFishingStore()
    fishing.setRandom(createRng(9))
    const wallet = useWalletStore()
    fishing.completed = LEVELS.map((level) => level.id)
    fishing.open()
    expect(fishing.levelIndex).toBe(LEVELS.length - 1)
    playLevel(fishing)
    expect(wallet.quantas).toBe(5)
    fishing.proceed()
    playLevel(fishing)
    expect(wallet.quantas).toBe(10)
  })

  it('a explicação para o tempo até ser lida e pode ser reaberta', () => {
    const fishing = useFishingStore()
    fishing.setRandom(createRng(2))
    fishing.open()
    expect(fishing.introPage).toBe(0)
    const before = fishing.sim?.time ?? 0
    for (let i = 0; i < 120; i++) fishing.advance(DT, 0)
    expect(fishing.sim?.time).toBe(before)
    const pages = fishing.level?.intro.length ?? 0
    for (let i = 0; i < pages; i++) fishing.proceed()
    expect(fishing.introPage).toBe(-1)
    fishing.advance(DT, 0)
    expect(fishing.sim?.time ?? 0).toBeGreaterThan(before)
    fishing.showIntro()
    expect(fishing.introPage).toBe(0)
  })

  it('a legenda explica o que as ondas fazem', () => {
    const fishing = useFishingStore()
    fishing.setRandom(createRng(2))
    fishing.open()
    while (fishing.introPage >= 0) fishing.proceed()
    fishing.advance(DT, 0)
    expect(fishing.view.caption.length).toBeGreaterThan(10)
  })

  it('limpar o progresso fecha e zera', () => {
    const fishing = useFishingStore()
    fishing.open()
    fishing.completed = ['ondas-somam']
    fishing.clearProgress()
    expect(fishing.isOpen).toBe(false)
    expect(fishing.completed).toEqual([])
  })
})
