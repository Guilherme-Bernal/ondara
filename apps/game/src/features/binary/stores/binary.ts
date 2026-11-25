import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { QUESTIONS } from '../questions'

const STORAGE_KEY = 'ondara:binary'
/** Desfoque (em px) do mapa antes de acertar qualquer pergunta. */
export const MAX_BLUR = 14

function load(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter((id): id is string => QUESTIONS.some((q) => q.id === id))
  } catch {
    return []
  }
}

function save(ids: readonly string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Sem armazenamento: o progresso só vale nesta sessão.
  }
}

export interface Feedback {
  readonly chosen: number
  readonly correct: boolean
}

export const useBinaryStore = defineStore('binary', () => {
  const isOpen = ref(false)
  const solved = ref<string[]>(load())
  const feedback = ref<Feedback | undefined>()

  /** Primeira pergunta ainda não acertada. */
  const question = computed(() => QUESTIONS.find((q) => !solved.value.includes(q.id)))
  const done = computed(() => question.value === undefined)
  const blur = computed(() => MAX_BLUR * (1 - solved.value.length / QUESTIONS.length))

  function open(): void {
    feedback.value = undefined
    isOpen.value = true
  }

  function close(): void {
    isOpen.value = false
    feedback.value = undefined
  }

  /** Responde a pergunta atual. Só vale uma vez até chamar `next`. */
  function answer(choice: number): void {
    const current = question.value
    if (!current || feedback.value) return
    const correct = choice === current.answer
    feedback.value = { chosen: choice, correct }
    if (correct) {
      solved.value.push(current.id)
      save(solved.value)
    }
  }

  /** Depois da resposta: segue para a próxima pergunta (ou repete a mesma, se errou). */
  function next(): void {
    feedback.value = undefined
  }

  /** Apaga o progresso (usado ao começar um jogo novo). */
  function clearProgress(): void {
    close()
    solved.value = []
    save([])
  }

  return {
    isOpen,
    solved,
    feedback,
    question,
    done,
    blur,
    open,
    close,
    answer,
    next,
    clearProgress,
  }
})
