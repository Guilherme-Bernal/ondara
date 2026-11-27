import { createRng } from '@ondara/quantum'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import {
  BIASES,
  GAME_BALLS,
  GAME_ROUNDS,
  LEVELS,
  QUBIT_TARGETS,
  STUDY_BALLS,
  WARMUP_BALLS,
} from '../levels'
import { degreesForHeads, modeBucket } from '../plinko'
import { useCoinStore } from './coin'

const DT = 1 / 60

type Store = ReturnType<typeof useCoinStore>

/** Deixa o tempo correr até não haver mais bolinhas no ar (com limite, para nunca travar). */
function settle(coin: Store): void {
  for (let i = 0; i < 60 * 60 && coin.busy; i++) coin.advance(DT)
}

function skipIntro(coin: Store): void {
  while (coin.introPage >= 0) coin.proceed()
}

function openLevel(index: number, seed = 1): Store {
  const coin = useCoinStore()
  coin.setRandom(createRng(seed))
  coin.completed = LEVELS.slice(0, index).map((level) => level.id)
  coin.open()
  skipIntro(coin)
  return coin
}

describe('plinko do Bit (store)', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('a explicação para o tempo até ser lida e pode ser reaberta', () => {
    const coin = useCoinStore()
    coin.setRandom(createRng(2))
    coin.open()
    expect(coin.introPage).toBe(0)
    coin.drop(5)
    expect(coin.busy).toBe(false)
    for (let i = 0; i < 100; i++) coin.advance(DT)
    expect(coin.landed).toBe(0)
    skipIntro(coin)
    coin.drop(1)
    expect(coin.busy).toBe(true)
    coin.showIntro()
    expect(coin.introPage).toBe(0)
  })

  describe('etapa 1: cada pino é uma moeda', () => {
    it('só pede a aposta depois de soltar bolinhas, e só o balde do meio vence', () => {
      const coin = openLevel(0)
      const wallet = useWalletStore()
      coin.placeBet(2)
      expect(coin.phase).toBe('drop')
      coin.drop(WARMUP_BALLS)
      settle(coin)
      expect(coin.landed).toBe(WARMUP_BALLS)
      expect(coin.phase).toBe('answer')

      coin.placeBet(0)
      settle(coin)
      expect(coin.levelDone).toBe(false)
      expect(coin.tone).toBe('bad')
      expect(coin.phase).toBe('answer')

      coin.placeBet(modeBucket(coin.rows))
      settle(coin)
      expect(coin.levelDone).toBe(true)
      expect(coin.completed).toContain('cara-ou-coroa')
      expect(wallet.quantas).toBe(3)
    })

    it('apertar Enter sem parar só solta bolinhas e não vence', () => {
      const coin = openLevel(0)
      for (let i = 0; i < 60 * 30; i++) {
        coin.proceed()
        coin.advance(DT)
      }
      expect(coin.levelDone).toBe(false)
    })
  })

  describe('etapa 2: a moeda viciada', () => {
    it('quem lê a proporção medida acerta a chance em qualquer sorteio', () => {
      for (let seed = 1; seed <= 12; seed++) {
        setActivePinia(createPinia())
        const coin = openLevel(1, seed)
        coin.drop(STUDY_BALLS)
        settle(coin)
        expect(coin.phase).toBe('answer')
        const guess = BIASES.reduce((best, b) =>
          Math.abs(b - coin.leftPercent) < Math.abs(best - coin.leftPercent) ? b : best,
        )
        coin.answerBias(guess)
        expect(coin.levelDone, `semente ${String(seed)}`).toBe(true)
      }
    })

    it('errar manda soltar mais bolinhas antes de tentar de novo', () => {
      const coin = openLevel(1, 3)
      expect(coin.secretBias).not.toBe(50)
      coin.answerBias(50)
      expect(coin.levelDone).toBe(false)
      coin.drop(STUDY_BALLS)
      settle(coin)
      coin.answerBias(50)
      expect(coin.tone).toBe('bad')
      expect(coin.phase).toBe('drop')
      coin.answerBias(coin.secretBias)
      expect(coin.levelDone).toBe(false)
      coin.drop(10)
      settle(coin)
      expect(coin.phase).toBe('answer')
      coin.answerBias(coin.secretBias)
      expect(coin.levelDone).toBe(true)
    })
  })

  describe('etapa 3: a moeda do Ket', () => {
    it('quem usa cos²(θ/2) acerta as três chances', () => {
      const coin = openLevel(2)
      for (const chance of QUBIT_TARGETS) {
        coin.setTheta(degreesForHeads(chance / 100))
        coin.lockAndDrop()
        settle(coin)
      }
      expect(coin.levelDone).toBe(true)
      expect(coin.completed).toContain('moeda-quantica')
    })

    it('um ângulo errado é recusado com explicação, e dá para tentar de novo', () => {
      const coin = openLevel(2)
      coin.setTheta(10)
      coin.lockAndDrop()
      settle(coin)
      expect(coin.levelDone).toBe(false)
      expect(coin.targetIndex).toBe(0)
      expect(coin.tone).toBe('bad')
      expect(coin.message).toContain('cos²')
      coin.setTheta(90)
      coin.lockAndDrop()
      settle(coin)
      expect(coin.targetIndex).toBe(1)
    })

    it('girar a seta segurando a tecla muda o ângulo, e não gira com bolinhas caindo', () => {
      const coin = openLevel(2)
      for (let i = 0; i < 60; i++) coin.advance(DT, 1)
      expect(coin.theta).toBeGreaterThan(130)
      coin.lockAndDrop()
      coin.advance(DT)
      const frozen = coin.theta
      coin.advance(DT, 1)
      expect(coin.theta).toBe(frozen)
      settle(coin)
    })

    it('o ângulo fica entre 0° e 180°', () => {
      const coin = openLevel(2)
      coin.setTheta(-30)
      expect(coin.theta).toBe(0)
      coin.setTheta(400)
      expect(coin.theta).toBe(180)
    })
  })

  describe('etapa 4: o plinko do Bit', () => {
    it('mirando em cada alvo as rodadas terminam, pagam os acertos e entregam a carta', () => {
      const coin = openLevel(3, 7)
      const wallet = useWalletStore()
      const journal = useJournalStore()
      for (let round = 0; round < GAME_ROUNDS; round++) {
        expect(coin.round).toBe(round)
        coin.setTheta(degreesForHeads(1 - coin.target / coin.rows))
        for (let ball = 0; ball < GAME_BALLS; ball++) {
          coin.fire()
          settle(coin)
        }
      }
      expect(coin.levelDone).toBe(true)
      expect(coin.done).toBe(true)
      expect(wallet.quantas).toBe(4 + coin.hits)
      expect(journal.has('moeda-do-bit')).toBe(true)
    })

    it('o alvo nunca é uma ponta e só cai uma bolinha por vez', () => {
      const coin = openLevel(3, 5)
      for (let seed = 1; seed < 40; seed++) {
        coin.setRandom(createRng(seed))
        coin.open()
        skipIntro(coin)
        expect(coin.target).toBeGreaterThan(0)
        expect(coin.target).toBeLessThan(coin.rows)
      }
      coin.fire()
      coin.fire()
      expect(coin.ballsThisRound).toBe(1)
    })

    it('a chance de acertar sobe quando o ângulo mira no alvo', () => {
      const coin = openLevel(3, 2)
      coin.setTheta(0)
      const bad = coin.hitChance
      coin.setTheta(degreesForHeads(1 - coin.target / coin.rows))
      expect(coin.hitChance).toBeGreaterThan(bad)
      expect(coin.hitChance).toBeGreaterThan(0.3)
    })

    it('mirar bem rende muito mais do que o ângulo errado', () => {
      let aimed = 0
      let wrong = 0
      for (let seed = 1; seed <= 6; seed++) {
        for (const mode of ['aim', 'wrong'] as const) {
          setActivePinia(createPinia())
          const coin = openLevel(3, seed)
          for (let round = 0; round < GAME_ROUNDS; round++) {
            coin.setTheta(mode === 'aim' ? degreesForHeads(1 - coin.target / coin.rows) : 0)
            for (let ball = 0; ball < GAME_BALLS; ball++) {
              coin.fire()
              settle(coin)
            }
          }
          if (mode === 'aim') aimed += coin.hits
          else wrong += coin.hits
        }
      }
      expect(aimed).toBeGreaterThan(wrong + 6)
    })
  })

  it('jogando tudo, as quatro etapas pagam 20 quantas de bônus e dão a carta final', () => {
    const coin = useCoinStore()
    coin.setRandom(createRng(11))
    const journal = useJournalStore()
    const wallet = useWalletStore()
    coin.open()
    skipIntro(coin)
    coin.drop(WARMUP_BALLS)
    settle(coin)
    coin.placeBet(2)
    settle(coin)
    coin.proceed()
    skipIntro(coin)
    coin.drop(STUDY_BALLS)
    settle(coin)
    coin.answerBias(coin.secretBias)
    coin.proceed()
    skipIntro(coin)
    for (const chance of QUBIT_TARGETS) {
      coin.setTheta(degreesForHeads(chance / 100))
      coin.lockAndDrop()
      settle(coin)
    }
    coin.proceed()
    skipIntro(coin)
    for (let round = 0; round < GAME_ROUNDS; round++) {
      coin.setTheta(degreesForHeads(1 - coin.target / coin.rows))
      for (let ball = 0; ball < GAME_BALLS; ball++) {
        coin.fire()
        settle(coin)
      }
    }
    expect(coin.done).toBe(true)
    expect(journal.has('moeda-do-bit')).toBe(true)
    expect(wallet.quantas).toBe(3 + 5 + 8 + 4 + coin.hits)
  })

  it('limpar o progresso fecha e zera', () => {
    const coin = useCoinStore()
    coin.open()
    coin.completed = ['cara-ou-coroa']
    coin.clearProgress()
    expect(coin.isOpen).toBe(false)
    expect(coin.completed).toEqual([])
  })
})
