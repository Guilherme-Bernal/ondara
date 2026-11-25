import { createRng, type Random } from '@ondara/quantum'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import {
  ask,
  isFound,
  isUseful,
  optimalQuestions,
  startSearch,
  toggled,
  valueOf,
  type Search,
} from '../bits'
import { LEVELS, type BitLevel } from '../levels'

const STORAGE_KEY = 'ondara:binary'
/** Desfoque (em px) do mapa antes de concluir qualquer etapa. */
export const MAX_BLUR = 14
const SEARCH_SIZE = 16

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

export type Tone = 'neutral' | 'good' | 'bad'

export const useBinaryStore = defineStore('binary', () => {
  const isOpen = ref(false)
  const completed = ref<string[]>(load())
  const levelIndex = ref(0)
  const bits = ref<number[]>([])
  const targetIndex = ref(0)
  const search = ref<Search | undefined>()
  /** O que o Shannon diz sobre a última jogada. */
  const message = ref('')
  const tone = ref<Tone>('neutral')
  /** Sobe a cada jogada com resposta, para o som reagir mesmo quando o texto se repete. */
  const tick = ref(0)
  /** A etapa foi vencida e espera o jogador seguir em frente. */
  const levelDone = ref(false)
  let random: Random = createRng(Date.now())

  const level = computed<BitLevel | undefined>(() => LEVELS.at(levelIndex.value))
  const value = computed(() => valueOf(bits.value))
  const target = computed(() => level.value?.targets.at(targetIndex.value))
  const done = computed(() => LEVELS.every((l) => completed.value.includes(l.id)))
  /** Primeira etapa ainda não concluída (ou a última, se todas estiverem). */
  const firstOpen = computed(() => {
    const index = LEVELS.findIndex((l) => !completed.value.includes(l.id))
    return index === -1 ? LEVELS.length - 1 : index
  })
  const blur = computed(() => MAX_BLUR * (1 - completed.value.length / LEVELS.length))

  function say(text: string, next: Tone): void {
    message.value = text
    tone.value = next
    tick.value++
  }

  function newSearch(): void {
    search.value = startSearch(Math.floor(random() * SEARCH_SIZE), SEARCH_SIZE)
  }

  function resetLevel(): void {
    const current = level.value
    bits.value = Array.from({ length: current?.bits ?? 0 }, () => 0)
    targetIndex.value = 0
    message.value = ''
    tone.value = 'neutral'
    levelDone.value = false
    search.value = undefined
    if (current?.kind === 'search') newSearch()
  }

  function complete(): void {
    const current = level.value
    if (!current) return
    levelDone.value = true
    if (!completed.value.includes(current.id)) {
      completed.value.push(current.id)
      save(completed.value)
    }
  }

  function open(): void {
    levelIndex.value = done.value ? 0 : firstOpen.value
    resetLevel()
    isOpen.value = true
  }

  function close(): void {
    isOpen.value = false
  }

  /** Volta a uma etapa já liberada. */
  function select(index: number): void {
    if (index < 0 || index > firstOpen.value || index >= LEVELS.length) return
    levelIndex.value = index
    resetLevel()
  }

  /** Vira o interruptor `index`. Vale nas etapas com bits (interruptor, números e byte). */
  function toggle(index: number): void {
    const current = level.value
    if (!current || levelDone.value || current.kind === 'search') return
    if (index < 0 || index >= bits.value.length) return
    bits.value = toggled(bits.value, index)
    const goal = target.value
    if (goal === undefined || value.value !== goal) return
    if (targetIndex.value + 1 < current.targets.length) {
      targetIndex.value++
      say(`Isso! Agora forme ${String(target.value)}.`, 'good')
    } else {
      say('Etapa concluída! O mapa fica um pouco mais nítido.', 'good')
      complete()
    }
  }

  /** No jogo de perguntas: "o número é menor que `threshold`?". */
  function askBelow(threshold: number): void {
    const current = search.value
    if (!current || levelDone.value || level.value?.kind !== 'search') return
    const useful = isUseful(current, threshold)
    const result = ask(current, threshold)
    search.value = result.search
    const answer = result.yes ? 'Sim' : 'Não'
    const note = useful
      ? ''
      : ' Essa pergunta não cortou nada: pergunte algo dentro do que ainda resta.'
    if (!isFound(result.search)) {
      say(
        `${answer}, o número ${result.yes ? 'é menor' : 'não é menor'} que ${String(threshold)}.${note}`,
        useful ? 'neutral' : 'bad',
      )
      return
    }
    const best = optimalQuestions(result.search)
    if (result.search.questions <= best) {
      say(
        `Era o ${String(result.search.lo)}, em ${String(result.search.questions)} perguntas. Cortar no meio sempre dá certo!`,
        'good',
      )
      complete()
    } else {
      say(
        `Era o ${String(result.search.lo)}, mas levou ${String(result.search.questions)} perguntas. Dá para achar em ${String(best)}: corte sempre as possibilidades pela metade. Vamos de novo.`,
        'bad',
      )
      newSearch()
    }
  }

  /** Depois de vencer a etapa: segue para a próxima (ou termina o desafio). */
  function next(): void {
    if (!levelDone.value) return
    if (levelIndex.value + 1 < LEVELS.length) {
      levelIndex.value++
      resetLevel()
    } else {
      levelDone.value = false
      message.value = ''
    }
  }

  /** Apaga o progresso (usado ao começar um jogo novo). */
  function clearProgress(): void {
    close()
    completed.value = []
    save([])
  }

  function setRandom(next: Random): void {
    random = next
  }

  return {
    isOpen,
    completed,
    levelIndex,
    level,
    bits,
    value,
    target,
    targetIndex,
    search,
    message,
    tone,
    tick,
    levelDone,
    done,
    blur,
    open,
    close,
    select,
    toggle,
    askBelow,
    next,
    clearProgress,
    setRandom,
  }
})
