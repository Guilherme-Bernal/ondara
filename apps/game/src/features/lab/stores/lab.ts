import { createRng, type Random } from '@ondara/quantum'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useJournalStore } from '../../journal/stores/journal'
import { FINAL_CARD, LEVELS, run, type GateName } from '../levels'

const STORAGE_KEY = 'ondara:lab'
/** Quantas caixas idênticas são abertas para mostrar as chances na prática. */
const SAMPLES = 20

function load(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter((id): id is string => LEVELS.some((level) => level.id === id))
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

export interface Opening {
  /** O que a medição deu desta vez. */
  readonly outcome: 0 | 1
  /** Quantas de 20 caixas idênticas dariam 1. */
  readonly ones: number
  readonly samples: number
  /** O objetivo da fase foi cumprido? */
  readonly success: boolean
}

export const useLabStore = defineStore('lab', () => {
  /** Fase aberta, ou -1 com o laboratório fechado. */
  const levelIndex = ref(-1)
  const applied = ref<GateName[]>([])
  const opening = ref<Opening | undefined>()
  const completed = ref<string[]>(load())
  let random: Random = createRng(Date.now())

  const isOpen = computed(() => levelIndex.value >= 0)
  const level = computed(() => LEVELS.at(levelIndex.value))
  const state = computed(() => run(applied.value))
  const goalMet = computed(() => level.value?.goal(state.value) ?? false)
  const allDone = computed(() => LEVELS.every((l) => completed.value.includes(l.id)))
  /** Primeira fase ainda não concluída (ou a última, se todas estiverem). */
  const firstOpen = computed(() => {
    const index = LEVELS.findIndex((l) => !completed.value.includes(l.id))
    return index === -1 ? LEVELS.length - 1 : index
  })

  function isUnlocked(index: number): boolean {
    return index <= firstOpen.value
  }

  function reset(): void {
    applied.value = []
    opening.value = undefined
  }

  function open(): void {
    reset()
    levelIndex.value = allDone.value ? 0 : firstOpen.value
  }

  function close(): void {
    levelIndex.value = -1
    reset()
  }

  function select(index: number): void {
    if (!isUnlocked(index) || index >= LEVELS.length) return
    reset()
    levelIndex.value = index
  }

  function apply(name: GateName): void {
    const current = level.value
    if (!current?.gates.includes(name) || opening.value) return
    applied.value.push(name)
  }

  function undo(): void {
    if (!opening.value) applied.value.pop()
  }

  /** Abre a caixa: mede o qubit. Conclui a fase se o objetivo estava cumprido. */
  function openBox(rng: Random = random): void {
    const current = level.value
    if (!current || opening.value) return
    const before = state.value
    const success = current.goal(before)
    const outcome = before.measure(0, rng).outcome
    let ones = 0
    for (let i = 0; i < SAMPLES; i++) ones += before.sample(rng)
    opening.value = { outcome, ones, samples: SAMPLES, success }
    if (success) complete(current.id, current.card)
  }

  function complete(levelId: string, card: string | undefined): void {
    const journal = useJournalStore()
    if (!completed.value.includes(levelId)) {
      completed.value.push(levelId)
      save(completed.value)
    }
    if (card !== undefined) journal.collect(card)
    if (allDone.value) journal.collect(FINAL_CARD)
  }

  /** Depois de abrir: avança se deu certo, ou recomeça a fase se não deu. */
  function proceed(): void {
    const result = opening.value
    if (!result) return
    if (result.success && levelIndex.value + 1 < LEVELS.length) {
      reset()
      levelIndex.value++
    } else if (result.success) {
      close()
    } else {
      reset()
    }
  }

  /** Apaga o progresso das fases (usado ao começar um jogo novo). */
  function clearProgress(): void {
    close()
    completed.value = []
    save([])
  }

  function setRandom(next: Random): void {
    random = next
  }

  return {
    levelIndex,
    applied,
    opening,
    completed,
    isOpen,
    level,
    state,
    goalMet,
    allDone,
    isUnlocked,
    open,
    close,
    select,
    apply,
    undo,
    reset,
    openBox,
    proceed,
    clearProgress,
    setRandom,
  }
})
