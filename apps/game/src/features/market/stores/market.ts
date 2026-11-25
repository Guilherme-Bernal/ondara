import { createRng, type Random } from '@ondara/quantum'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import { discounted, PROBLEMS, STOCK, pickQuestions, type Problem, type Question } from '../market'

const STORAGE_KEY = 'ondara:market'
/** Perguntas por desafio e acertos necessários para ganhar o cupom. */
export const QUESTIONS_PER_CHALLENGE = 5
export const CORRECT_FOR_COUPON = 4

export type Tab = 'loja' | 'palavras' | 'recompensas'
export type Tone = 'neutral' | 'good' | 'bad'

interface Saved {
  solved: string[]
  coupon: boolean
}

function load(): Saved {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    if (typeof raw !== 'object' || raw === null) return { solved: [], coupon: false }
    const { solved, coupon } = raw as { solved?: unknown; coupon?: unknown }
    return {
      solved: Array.isArray(solved)
        ? solved.filter((id): id is string => PROBLEMS.some((p) => p.id === id))
        : [],
      coupon: coupon === true,
    }
  } catch {
    return { solved: [], coupon: false }
  }
}

function save(data: Saved): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Sem armazenamento: o progresso só vale nesta sessão.
  }
}

export const useMarketStore = defineStore('market', () => {
  const journal = useJournalStore()
  const wallet = useWalletStore()
  const saved = load()
  const isOpen = ref(false)
  const tab = ref<Tab>('loja')
  const solved = ref<string[]>(saved.solved)
  const coupon = ref(saved.coupon)
  const message = ref('')
  const tone = ref<Tone>('neutral')
  /** Sobe a cada resposta, para o som reagir mesmo quando o texto se repete. */
  const tick = ref(0)
  let random: Random = createRng(Date.now())

  // Desafio de palavras.
  const questions = ref<Question[]>([])
  const questionIndex = ref(0)
  const correct = ref(0)
  /** Opção escolhida na pergunta atual (indefinida enquanto não responde). */
  const chosen = ref<number | undefined>()
  const challengeDone = ref(false)

  const question = computed<Question | undefined>(() => questions.value.at(questionIndex.value))
  const bounties = computed<readonly Problem[]>(() => PROBLEMS)
  const unsolved = computed(() => PROBLEMS.filter((p) => !solved.value.includes(p.id)).length)

  function say(text: string, next: Tone): void {
    message.value = text
    tone.value = next
    tick.value++
  }

  function persist(): void {
    save({ solved: solved.value, coupon: coupon.value })
  }

  function open(): void {
    isOpen.value = true
    tab.value = 'loja'
    message.value = ''
    tone.value = 'neutral'
  }

  function close(): void {
    isOpen.value = false
  }

  function setTab(next: Tab): void {
    tab.value = next
    message.value = ''
    tone.value = 'neutral'
  }

  /** Preço que o jogador pagaria agora por uma carta da loja, com cupom se houver. */
  function priceOf(cardId: string): number | undefined {
    const item = STOCK.find((s) => s.card === cardId)
    if (!item) return undefined
    return coupon.value ? discounted(item.price) : item.price
  }

  function buy(cardId: string): void {
    const price = priceOf(cardId)
    if (price === undefined) return
    if (journal.has(cardId)) {
      say('Essa você já tem. Eu não vendo a mesma história duas vezes.', 'neutral')
      return
    }
    if (!wallet.spend(price)) {
      say(
        `Faltam quantas: custa ${String(price)}. Pesque, plante ou resolva uma recompensa.`,
        'bad',
      )
      return
    }
    journal.collect(cardId)
    const used = coupon.value
    if (used) {
      coupon.value = false
      persist()
    }
    say(
      used
        ? `Vendido com desconto de ${String(price)} quantas. Recibo em três vias.`
        : `Vendido por ${String(price)} quantas. Recibo em três vias.`,
      'good',
    )
  }

  /** Começa um desafio novo: 5 perguntas sorteadas, metade Erdős e metade Backus em média. */
  function startChallenge(): void {
    questions.value = pickQuestions(random, QUESTIONS_PER_CHALLENGE)
    questionIndex.value = 0
    correct.value = 0
    chosen.value = undefined
    challengeDone.value = false
    message.value = ''
    tone.value = 'neutral'
  }

  function answerQuestion(index: number): void {
    const current = question.value
    if (!current || chosen.value !== undefined || challengeDone.value) return
    if (index < 0 || index >= current.options.length) return
    chosen.value = index
    if (index === current.answer) {
      correct.value++
      say(`Certo! ${current.fact}`, 'good')
    } else {
      say(`Quase. Era "${current.options[current.answer] ?? ''}". ${current.fact}`, 'bad')
    }
  }

  function nextQuestion(): void {
    if (chosen.value === undefined || challengeDone.value) return
    if (questionIndex.value + 1 < questions.value.length) {
      questionIndex.value++
      chosen.value = undefined
      message.value = ''
      tone.value = 'neutral'
      return
    }
    challengeDone.value = true
    if (correct.value >= CORRECT_FOR_COUPON && !coupon.value) {
      coupon.value = true
      persist()
      say(
        `${String(correct.value)} de ${String(QUESTIONS_PER_CHALLENGE)}! O Backus emite um cupom de 30% na próxima compra.`,
        'good',
      )
    } else if (correct.value >= CORRECT_FOR_COUPON) {
      say(
        `${String(correct.value)} de ${String(QUESTIONS_PER_CHALLENGE)}! Você já tem um cupom guardado.`,
        'good',
      )
    } else {
      say(
        `${String(correct.value)} de ${String(QUESTIONS_PER_CHALLENGE)}. Com ${String(CORRECT_FOR_COUPON)} acertos sai um cupom. Tente de novo.`,
        'neutral',
      )
    }
  }

  /** Responde uma recompensa. Paga uma vez, na primeira resposta certa. */
  function answerProblem(id: string, index: number): void {
    const problem = PROBLEMS.find((p) => p.id === id)
    if (!problem || solved.value.includes(id)) return
    if (index < 0 || index >= problem.options.length) return
    if (index !== problem.answer) {
      say('Não é isso. Pense de novo, a recompensa continua valendo.', 'bad')
      return
    }
    solved.value.push(id)
    persist()
    wallet.earn(problem.reward)
    say(`Resolvido! ${String(problem.reward)} quantas. ${problem.fact}`, 'good')
  }

  /** Apaga o progresso (usado ao começar um jogo novo). */
  function clearProgress(): void {
    close()
    solved.value = []
    coupon.value = false
    questions.value = []
    challengeDone.value = false
    persist()
  }

  function setRandom(next: Random): void {
    random = next
  }

  return {
    isOpen,
    tab,
    solved,
    coupon,
    message,
    tone,
    tick,
    questions,
    questionIndex,
    question,
    correct,
    chosen,
    challengeDone,
    bounties,
    unsolved,
    open,
    close,
    setTab,
    priceOf,
    buy,
    startChallenge,
    answerQuestion,
    nextQuestion,
    answerProblem,
    clearProgress,
    setRandom,
  }
})
