import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import { PROBLEMS } from '../market'
import { CORRECT_FOR_COUPON, QUESTIONS_PER_CHALLENGE, useMarketStore } from './market'

type Market = ReturnType<typeof useMarketStore>

/** Responde o desafio inteiro, acertando `right` perguntas e errando o resto. */
function play(market: Market, right: number): void {
  market.startChallenge()
  for (let i = 0; i < QUESTIONS_PER_CHALLENGE; i++) {
    const current = market.question
    if (!current) throw new Error('sem pergunta')
    const wrong = (current.answer + 1) % current.options.length
    market.answerQuestion(i < right ? current.answer : wrong)
    market.nextQuestion()
  }
}

describe('useMarketStore', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('abre na loja', () => {
    const market = useMarketStore()
    market.open()
    expect(market.isOpen).toBe(true)
    expect(market.tab).toBe('loja')
  })

  it('compra uma carta gastando quantas e não vende duas vezes', () => {
    const market = useMarketStore()
    const wallet = useWalletStore()
    const journal = useJournalStore()
    wallet.earn(20)
    market.buy('euler')
    expect(journal.has('euler')).toBe(true)
    expect(wallet.quantas).toBe(8)
    market.buy('euler')
    expect(wallet.quantas).toBe(8)
    expect(market.tone).toBe('neutral')
  })

  it('sem quantas não compra, e item que não existe é ignorado', () => {
    const market = useMarketStore()
    const journal = useJournalStore()
    market.buy('turing')
    expect(journal.has('turing')).toBe(false)
    expect(market.tone).toBe('bad')
    market.buy('nao-existe')
    expect(market.priceOf('nao-existe')).toBeUndefined()
  })

  it('4 acertos ganham um cupom de 30%, usado na próxima compra', () => {
    const market = useMarketStore()
    const wallet = useWalletStore()
    wallet.earn(40)
    play(market, CORRECT_FOR_COUPON)
    expect(market.challengeDone).toBe(true)
    expect(market.coupon).toBe(true)
    expect(market.priceOf('turing')).toBe(18)
    market.buy('turing')
    expect(wallet.quantas).toBe(22)
    expect(market.coupon).toBe(false)
    expect(market.priceOf('marie-curie')).toBe(25)
  })

  it('menos de 4 acertos não dá cupom', () => {
    const market = useMarketStore()
    play(market, 3)
    expect(market.coupon).toBe(false)
    expect(market.tone).toBe('neutral')
  })

  it('não troca de pergunta antes de responder, nem responde duas vezes', () => {
    const market = useMarketStore()
    market.startChallenge()
    market.nextQuestion()
    expect(market.questionIndex).toBe(0)
    const current = market.question
    market.answerQuestion(current?.answer ?? 0)
    const score = market.correct
    market.answerQuestion(current?.answer ?? 0)
    expect(market.correct).toBe(score)
  })

  it('recompensa: errar não paga, acertar paga uma única vez', () => {
    const market = useMarketStore()
    const wallet = useWalletStore()
    const problem = PROBLEMS.at(0)
    if (!problem) throw new Error('sem problema')
    market.answerProblem(problem.id, (problem.answer + 1) % problem.options.length)
    expect(wallet.quantas).toBe(0)
    expect(market.tone).toBe('bad')
    market.answerProblem(problem.id, problem.answer)
    expect(wallet.quantas).toBe(problem.reward)
    market.answerProblem(problem.id, problem.answer)
    expect(wallet.quantas).toBe(problem.reward)
    expect(market.unsolved).toBe(PROBLEMS.length - 1)
  })

  it('guarda o cupom e as recompensas, e um jogo novo apaga', () => {
    const market = useMarketStore()
    play(market, 5)
    const problem = PROBLEMS.at(1)
    if (!problem) throw new Error('sem problema')
    market.answerProblem(problem.id, problem.answer)
    setActivePinia(createPinia())
    const resumed = useMarketStore()
    expect(resumed.coupon).toBe(true)
    expect(resumed.solved).toEqual([problem.id])
    resumed.clearProgress()
    setActivePinia(createPinia())
    const fresh = useMarketStore()
    expect(fresh.coupon).toBe(false)
    expect(fresh.solved).toEqual([])
  })
})
