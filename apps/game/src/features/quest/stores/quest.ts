import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useCoinStore } from '../../coin/stores/coin'
import { useFishingStore } from '../../fishing/stores/fishing'
import { useGardenStore } from '../../garden/stores/garden'
import { useJournalStore } from '../../journal/stores/journal'
import { useLabStore } from '../../lab/stores/lab'

const STORAGE_KEY = 'ondara:quest'
/** Cartas guardadas nos quartos dos tutores. */
const ROOM_CARDS = [
  'equacao-de-schrodinger',
  'o-que-e-a-vida',
  'shannon-malabarista',
  'maquina-inutil',
  'cartas-com-einstein',
  'caderno-de-cabeceira',
  'bit-de-tukey',
  'caixa-de-pecas',
] as const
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
export type Condition =
  | 'lab-done'
  | 'ready'
  | 'schrodinger-met'
  | 'shannon-met'
  | 'bit-met'
  | 'coin-done'
  | 'mare-met'
  | 'fishing-done'
  | 'fase-met'
  | 'garden-done'
  | 'erdos-met'
  | 'backus-met'
  | 'map-done'

export const useQuestStore = defineStore('quest', () => {
  const journal = useJournalStore()
  const lab = useLabStore()
  const coin = useCoinStore()
  const fishing = useFishingStore()
  const garden = useGardenStore()
  const finished = ref(load())
  /** Tela de fim de capítulo aberta. */
  const ending = ref(false)

  const tutorsMet = computed(() => journal.has('schrodinger') && journal.has('shannon'))
  const ketAwake = computed(() => journal.has('ket'))
  /** O Shannon já entregou o Ábaco de Bits (o minimapa). */
  const mapDone = computed(() => journal.has('abaco-de-bits'))
  const roomsExplored = computed(() => ROOM_CARDS.every((id) => journal.has(id)))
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
    if (!mapDone.value) {
      return 'Fale com o Shannon e vença o desafio de bits para limpar o mapa.'
    }
    if (!roomsExplored.value) {
      return 'Explore os quartos do Schrödinger e do Shannon: há conhecimento nas estantes e no quadro.'
    }
    if (!neighborsMet.value) {
      return 'Conheça os moradores do Vale (opcional) ou siga pela estrada ao sul.'
    }
    return 'Siga pela estrada ao sul. A viagem começa.'
  })

  function isMet(condition: Condition): boolean {
    switch (condition) {
      case 'lab-done':
        return lab.allDone
      case 'schrodinger-met':
        return journal.has('schrodinger')
      case 'shannon-met':
        return journal.has('shannon')
      case 'bit-met':
        return journal.has('bit')
      case 'coin-done':
        return coin.done
      case 'mare-met':
        return journal.has('seu-mare')
      case 'fishing-done':
        return fishing.done
      case 'fase-met':
        return journal.has('dona-fase')
      case 'garden-done':
        return garden.done
      case 'erdos-met':
        return journal.has('erdos')
      case 'backus-met':
        return journal.has('backus')
      case 'map-done':
        return mapDone.value
      case 'ready':
        return ready.value
    }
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
