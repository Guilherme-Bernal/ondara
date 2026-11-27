import { createRng, type Random } from '@ondara/quantum'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useJournalStore } from '../../journal/stores/journal'
import { FINAL_CARD, GATES, goalMet, LEVELS, run, TEXTS, type GateName, type Step } from '../levels'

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
  /** O que a medição deu desta vez: o índice da base (0 a 3 com 2 qubits). */
  readonly outcome: number
  /** Quantas das caixas idênticas deram cada resultado, na ordem da base. */
  readonly counts: readonly number[]
  readonly samples: number
  /** O objetivo da fase foi cumprido? */
  readonly success: boolean
}

export const useLabStore = defineStore('lab', () => {
  /** Fase aberta, ou -1 com o laboratório fechado. */
  const levelIndex = ref(-1)
  const applied = ref<Step[]>([])
  const opening = ref<Opening | undefined>()
  const completed = ref<string[]>(load())
  /** Página da explicação em exibição (-1 = jogando). */
  const introPage = ref(-1)
  /** Qubit em que as portas de 1 qubit atuam (só importa com 2 qubits). */
  const selected = ref<0 | 1>(0)
  /** Mensagem sobre o que a última porta fez. */
  const caption = ref('')
  let random: Random = createRng(Date.now())

  const isOpen = computed(() => levelIndex.value >= 0)
  const level = computed(() => LEVELS.at(levelIndex.value))
  const text = computed(() => TEXTS[level.value?.id ?? ''])
  const qubits = computed(() => level.value?.qubits ?? 1)
  const state = computed(() => run(applied.value, qubits.value))
  const matches = computed(() => (level.value ? goalMet(level.value, applied.value) : false))
  const allDone = computed(() => LEVELS.every((l) => completed.value.includes(l.id)))
  const full = computed(() => applied.value.length >= (level.value?.maxSteps ?? 0))
  /** Primeira fase ainda não concluída (ou a última, se todas estiverem). */
  const firstOpen = computed(() => {
    const index = LEVELS.findIndex((l) => !completed.value.includes(l.id))
    return index === -1 ? LEVELS.length - 1 : index
  })

  function isUnlocked(index: number): boolean {
    return index <= firstOpen.value
  }

  function enter(index: number): void {
    levelIndex.value = index
    applied.value = []
    opening.value = undefined
    selected.value = 0
    caption.value = ''
    introPage.value = (TEXTS[LEVELS.at(index)?.id ?? '']?.intro.length ?? 0) > 0 ? 0 : -1
  }

  function reset(): void {
    applied.value = []
    opening.value = undefined
    caption.value = ''
  }

  function open(): void {
    enter(allDone.value ? 0 : firstOpen.value)
  }

  function close(): void {
    levelIndex.value = -1
    reset()
    introPage.value = -1
  }

  function select(index: number): void {
    if (!isUnlocked(index) || index >= LEVELS.length) return
    enter(index)
  }

  function selectQubit(qubit: 0 | 1): void {
    if (qubits.value > 1) selected.value = qubit
  }

  /** Coloca uma porta no circuito. Na CNOT, o qubit escolhido é o alvo. */
  function apply(name: GateName): void {
    const current = level.value
    if (!current?.gates.includes(name) || opening.value || introPage.value >= 0 || full.value)
      return
    if (name === 'CNOT' && current.qubits < 2) return
    applied.value.push({ gate: name, target: current.qubits > 1 ? selected.value : 0 })
    caption.value = GATES[name].effect
  }

  function undo(): void {
    if (opening.value || introPage.value >= 0) return
    applied.value.pop()
    caption.value = ''
  }

  /** Abre a caixa: mede o circuito. Conclui a fase se o objetivo estava cumprido. */
  function openBox(rng: Random = random): void {
    const current = level.value
    if (!current || opening.value || introPage.value >= 0) return
    const before = state.value
    const success = matches.value
    const outcome = before.sample(rng)
    const counts = Array.from({ length: before.dimension }, () => 0)
    for (let i = 0; i < SAMPLES; i++) {
      const index = before.sample(rng)
      counts[index] = (counts[index] ?? 0) + 1
    }
    opening.value = { outcome, counts, samples: SAMPLES, success }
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

  /** Enter: avança a explicação, ou, depois de abrir, avança se deu certo ou recomeça se não deu. */
  function proceed(): void {
    if (introPage.value >= 0) {
      const pages = text.value?.intro.length ?? 0
      introPage.value = introPage.value + 1 < pages ? introPage.value + 1 : -1
      return
    }
    const result = opening.value
    if (!result) return
    if (result.success && levelIndex.value + 1 < LEVELS.length) enter(levelIndex.value + 1)
    else if (result.success) close()
    else reset()
  }

  /** Reabre a explicação da fase. */
  function showIntro(): void {
    if (!opening.value) introPage.value = 0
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
    introPage,
    selected,
    caption,
    isOpen,
    level,
    text,
    qubits,
    state,
    matches,
    allDone,
    full,
    isUnlocked,
    open,
    close,
    select,
    selectQubit,
    apply,
    undo,
    reset,
    openBox,
    proceed,
    showIntro,
    clearProgress,
    setRandom,
  }
})
