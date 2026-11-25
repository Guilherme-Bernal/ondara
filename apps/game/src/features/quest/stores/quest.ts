import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useJournalStore } from '../../journal/stores/journal'
import { useLabStore } from '../../lab/stores/lab'

const STORAGE_KEY = 'ondara:quest'
/** Moradores do Vale. Conhecê-los não é obrigatório para seguir viagem. */
const NEIGHBORS = ['seu-mare', 'dona-fase', 'bit'] as const

function load(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'done'
  } catch {
    return false
  }
}

function save(finished: boolean): void {
  try {
    if (finished) localStorage.setItem(STORAGE_KEY, 'done')
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Sem armazenamento: o progresso só vale nesta sessão.
  }
}

/** Condições que os diálogos podem pedir (ver `variant` em @ondara/content). */
export type Condition = 'lab-done' | 'ready'

export const useQuestStore = defineStore('quest', () => {
  const journal = useJournalStore()
  const lab = useLabStore()
  const finished = ref(load())
  /** Tela de fim de capítulo aberta. */
  const ending = ref(false)

  const tutorsMet = computed(() => journal.has('schrodinger') && journal.has('shannon'))
  const ketAwake = computed(() => journal.has('ket'))
  const neighborsMet = computed(() => NEIGHBORS.every((id) => journal.has(id)))
  /** O portão da estrada sul abre quando os tutores foram vistos e o Ket está acordado. */
  const ready = computed(() => tutorsMet.value && ketAwake.value)

  /** Próximo passo sugerido ao jogador. */
  const objective = computed(() => {
    if (!tutorsMet.value) {
      return 'Fale com o Schrödinger e com o Shannon, na casa dos tutores, ao norte.'
    }
    if (!ketAwake.value) {
      return 'Examine a caixa do Ket, no quarto do Schrödinger, e acorde o gato.'
    }
    if (finished.value) return 'Capítulo 1 concluído. Explore o Vale e complete o diário.'
    if (!neighborsMet.value) {
      return 'Conheça os moradores do Vale (opcional) ou siga pela estrada ao sul.'
    }
    return 'Siga pela estrada ao sul. A viagem começa.'
  })

  function isMet(condition: Condition): boolean {
    return condition === 'lab-done' ? lab.allDone : ready.value
  }

  /** Abre a tela de fim de capítulo e guarda que ele foi concluído. */
  function conclude(): void {
    finished.value = true
    ending.value = true
    save(true)
  }

  function dismiss(): void {
    ending.value = false
  }

  /** Apaga o progresso do capítulo (usado ao começar um jogo novo). */
  function clear(): void {
    finished.value = false
    ending.value = false
    save(false)
  }

  return { finished, ending, ready, objective, isMet, conclude, dismiss, clear }
})
