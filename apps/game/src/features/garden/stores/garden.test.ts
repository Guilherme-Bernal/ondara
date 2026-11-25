import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import { LEVELS } from '../levels'
import { useGardenStore } from './garden'

type Garden = ReturnType<typeof useGardenStore>

/** Sorteio fixo baixo: o tomate cai no canteiro 1 (medir dá 1) e todo tomate está no ponto. */
const low = (): number => 0.01
/** Sorteio fixo alto: o tomate cai no canteiro 0 (medir dá 0) e nenhum tomate está no ponto. */
const high = (): number => 0.99

function winCollapse(garden: Garden): void {
  garden.setRandom(high)
  for (let i = 0; i < 10 && !garden.levelDone; i++) {
    garden.look()
    garden.harvest(0)
  }
}

function winTwins(garden: Garden): void {
  for (let i = 0; i < 6; i++) {
    garden.pair('comum')
    garden.pair('gemea')
  }
}

function winEnough(garden: Garden): void {
  garden.setRandom(low)
  garden.setPicks(5)
  for (let i = 0; i < 10 && !garden.levelDone; i++) garden.pick()
}

describe('useGardenStore', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('abre na primeira etapa', () => {
    const garden = useGardenStore()
    garden.open()
    expect(garden.level?.id).toBe('colheita')
    expect(garden.seen).toBeUndefined()
  })

  it('olhar escolhe um canteiro, olhar de novo confere e colher no lugar certo vale', () => {
    const garden = useGardenStore()
    garden.setRandom(high)
    garden.open()
    garden.look()
    expect(garden.seen).toBe(0)
    garden.lookAgain()
    expect(garden.confirms).toBe(1)
    expect(garden.seen).toBe(0)
    garden.harvest(1)
    expect(garden.harvested).toBe(0)
    expect(garden.tone).toBe('bad')
    garden.look()
    garden.harvest(0)
    expect(garden.harvested).toBe(1)
  })

  it('colher sem olhar é um palpite que mede na hora', () => {
    const garden = useGardenStore()
    garden.setRandom(low)
    garden.open()
    garden.harvest(1)
    expect(garden.harvested).toBe(1)
    garden.harvest(0)
    expect(garden.harvested).toBe(1)
    expect(garden.seen).toBeUndefined()
  })

  it('três tomates concluem o passo 1 e pagam 3', () => {
    const garden = useGardenStore()
    garden.open()
    winCollapse(garden)
    expect(garden.earned).toBe(3)
    expect(useWalletStore().quantas).toBe(3)
  })

  it('gêmeos: só conclui depois de 6 pares em cada fileira, e dá a carta', () => {
    const garden = useGardenStore()
    garden.open()
    winCollapse(garden)
    garden.next()
    expect(garden.level?.kind).toBe('twins')
    for (let i = 0; i < 6; i++) garden.pair('gemea')
    expect(garden.levelDone).toBe(false)
    garden.pair('gemea')
    expect(garden.rows.gemea.pairs).toBe(6)
    expect(garden.rows.gemea.matches).toBe(6)
    winTwins(garden)
    expect(garden.levelDone).toBe(true)
    expect(garden.earned).toBe(5)
    expect(useJournalStore().has('emaranhamento')).toBe(true)
  })

  it('no ponto: poucos tomates falham, e 3 vidros concluem', () => {
    const garden = useGardenStore()
    garden.open()
    winCollapse(garden)
    garden.next()
    winTwins(garden)
    garden.next()
    expect(garden.level?.kind).toBe('enough')
    garden.setRandom(high)
    garden.pick()
    expect(garden.jars).toBe(0)
    expect(garden.tone).toBe('bad')
    garden.setPicks(99)
    expect(garden.picks).toBe(6)
    garden.setPicks(1)
    expect(garden.picks).toBe(3)
    winEnough(garden)
    expect(garden.jars).toBe(3)
    expect(garden.earned).toBe(8)
  })

  it('barraca: cada tomate custa 1, cada vidro paga 10 e a rodada acaba em 5', () => {
    const garden = useGardenStore()
    const wallet = useWalletStore()
    garden.open()
    winCollapse(garden)
    garden.next()
    winTwins(garden)
    garden.next()
    winEnough(garden)
    garden.next()
    expect(garden.level?.kind).toBe('stall')
    const before = wallet.quantas
    garden.setRandom(low)
    garden.setPicks(5)
    garden.pick()
    expect(wallet.quantas).toBe(before - 5 + 10)
    expect(garden.profit).toBe(5)
    garden.setRandom(high)
    garden.pick()
    expect(garden.profit).toBe(0)
    expect(garden.jars).toBe(1)
  })

  it('barraca: sem quantas não colhe', () => {
    const garden = useGardenStore()
    garden.open()
    garden.completed = LEVELS.slice(0, 3).map((level) => level.id)
    garden.close()
    garden.open()
    expect(garden.level?.id).toBe('barraca')
    expect(useWalletStore().quantas).toBe(0)
    garden.setPicks(4)
    garden.pick()
    expect(garden.rounds).toBe(0)
    expect(garden.tone).toBe('bad')
  })

  it('barraca: depois de 5 rodadas paga a etapa uma vez e abre outra rodada', () => {
    const garden = useGardenStore()
    const wallet = useWalletStore()
    wallet.earn(100)
    garden.open()
    garden.completed = LEVELS.slice(0, 3).map((level) => level.id)
    garden.close()
    garden.open()
    garden.setRandom(low)
    garden.setPicks(5)
    for (let i = 0; i < 5; i++) garden.pick()
    expect(garden.levelDone).toBe(true)
    expect(garden.earned).toBe(4)
    expect(garden.profit).toBe(25)
    expect(useJournalStore().has('molho-da-dona-fase')).toBe(true)
    garden.next()
    expect(garden.level?.id).toBe('barraca')
    expect(garden.rounds).toBe(0)
    garden.setPicks(5)
    const again = wallet.quantas
    for (let i = 0; i < 5; i++) garden.pick()
    expect(garden.earned).toBe(0)
    expect(wallet.quantas).toBe(again + 25)
  })

  it('guarda o progresso e um jogo novo apaga', () => {
    const garden = useGardenStore()
    garden.open()
    winCollapse(garden)
    setActivePinia(createPinia())
    const resumed = useGardenStore()
    expect(resumed.completed).toEqual(['colheita'])
    resumed.clearProgress()
    setActivePinia(createPinia())
    expect(useGardenStore().completed).toEqual([])
  })
})
