import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import { LEVELS } from '../levels'
import { useCoinStore } from './coin'

type Coin = ReturnType<typeof useCoinStore>

/** Sorteio que alterna cara e coroa: em qualquer número par de lançamentos dá 50%. */
function alternating(): () => number {
  let n = 0
  return () => (n++ % 2 === 0 ? 0.1 : 0.6)
}

function winGuess(coin: Coin): void {
  coin.setRandom(() => 0.1)
  for (let i = 0; i < 10; i++) coin.guess('cara')
}

function winLaw(coin: Coin): void {
  coin.setRandom(alternating())
  coin.choose(1)
  coin.launch(100)
}

function winQubit(coin: Coin): void {
  for (const degrees of [90, 60, 180]) {
    coin.setDegrees(degrees)
    coin.lock()
  }
}

describe('useCoinStore', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('abre na primeira etapa', () => {
    const coin = useCoinStore()
    coin.open()
    expect(coin.isOpen).toBe(true)
    expect(coin.level?.id).toBe('cara-ou-coroa')
    expect(coin.done).toBe(false)
  })

  it('cara ou coroa: dez lançamentos concluem e pagam 3 quantas', () => {
    const coin = useCoinStore()
    coin.open()
    winGuess(coin)
    expect(coin.hits).toBe(10)
    expect(coin.levelDone).toBe(true)
    expect(coin.earned).toBe(3)
    expect(useWalletStore().quantas).toBe(3)
  })

  it('não paga duas vezes ao repetir uma etapa', () => {
    const coin = useCoinStore()
    coin.open()
    winGuess(coin)
    coin.select(0)
    winGuess(coin)
    expect(useWalletStore().quantas).toBe(3)
    expect(coin.earned).toBe(0)
  })

  it('grandes números: o palpite errado não vale, o certo vale', () => {
    const coin = useCoinStore()
    coin.open()
    winGuess(coin)
    coin.next()
    expect(coin.level?.kind).toBe('law')
    coin.launch(100)
    expect(coin.tone).toBe('bad')
    coin.setRandom(alternating())
    coin.choose(2)
    coin.launch(100)
    expect(coin.levelDone).toBe(false)
    expect(coin.tone).toBe('bad')
    coin.choose(1)
    coin.launch(100)
    expect(coin.levelDone).toBe(true)
    expect(coin.earned).toBe(5)
  })

  it('10 lançamentos só mostram a variação, sem concluir', () => {
    const coin = useCoinStore()
    coin.open()
    winGuess(coin)
    coin.next()
    coin.choose(1)
    coin.setRandom(alternating())
    coin.launch(10)
    expect(coin.sample).toEqual({ total: 10, heads: 5 })
    expect(coin.levelDone).toBe(false)
    coin.launch(7)
    expect(coin.sample?.total).toBe(10)
  })

  it('moeda quântica: ângulo certo avança, errado é recusado', () => {
    const coin = useCoinStore()
    coin.open()
    winGuess(coin)
    coin.next()
    winLaw(coin)
    coin.next()
    expect(coin.level?.kind).toBe('qubit')
    coin.setDegrees(10)
    coin.lock()
    expect(coin.tone).toBe('bad')
    expect(coin.targetIndex).toBe(0)
    coin.setDegrees(90)
    expect(coin.chance).toBe(50)
    coin.lock()
    expect(coin.targetIndex).toBe(1)
    coin.setDegrees(500)
    expect(coin.degrees).toBe(180)
    coin.setDegrees(60)
    coin.lock()
    coin.setDegrees(180)
    coin.lock()
    expect(coin.levelDone).toBe(true)
    expect(coin.earned).toBe(8)
  })

  it('lançar a moeda quântica conta as faces', () => {
    const coin = useCoinStore()
    coin.open()
    winGuess(coin)
    coin.next()
    winLaw(coin)
    coin.next()
    coin.setDegrees(180)
    coin.flipQuantumCoin()
    coin.flipQuantumCoin()
    expect(coin.tally).toEqual({ cara: 0, coroa: 2 })
  })

  it('aposta justa termina em 10 rodadas, mesmo perdendo tudo, e fecha com a carta final', () => {
    const coin = useCoinStore()
    coin.open()
    winGuess(coin)
    coin.next()
    winLaw(coin)
    coin.next()
    winQubit(coin)
    coin.next()
    expect(coin.level?.kind).toBe('bet')
    coin.setRandom(() => 0.1)
    for (let i = 0; i < 10; i++) coin.bet('coroa')
    expect(coin.chips).toBe(0)
    expect(coin.levelDone).toBe(true)
    expect(coin.done).toBe(true)
    expect(useWalletStore().quantas).toBe(20)
    expect(useJournalStore().has('moeda-do-bit')).toBe(true)
    coin.next()
    expect(coin.isOpen).toBe(false)
  })

  it('guarda o progresso, só volta a etapas liberadas e um jogo novo apaga', () => {
    const coin = useCoinStore()
    coin.open()
    winGuess(coin)
    setActivePinia(createPinia())
    const resumed = useCoinStore()
    expect(resumed.completed).toEqual(['cara-ou-coroa'])
    resumed.open()
    expect(resumed.level?.id).toBe('grandes-numeros')
    resumed.select(3)
    expect(resumed.level?.id).toBe('grandes-numeros')
    resumed.clearProgress()
    setActivePinia(createPinia())
    expect(useCoinStore().completed).toEqual([])
    expect(LEVELS).toHaveLength(4)
  })
})
