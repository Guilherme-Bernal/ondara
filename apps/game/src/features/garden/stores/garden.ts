import { createRng, type Random } from '@ondara/quantum'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import {
  harvestPair,
  lookAtTomato,
  ripeCount,
  type Bed,
  type PairResult,
  type Row,
} from '../garden'
import {
  FINAL_CARD,
  JAR_PRICE,
  JARS_TO_FILL,
  LEVELS,
  MAX_PICK_FARM,
  MAX_PICK_STALL,
  MIN_PICK,
  NEED,
  PAIRS_PER_ROW,
  REPEAT_INDEX,
  STALL_ROUNDS,
  TOMATO_COST,
  TOMATOES_TO_HARVEST,
  type GardenLevel,
} from '../levels'

const STORAGE_KEY = 'ondara:garden'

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

interface RowTally {
  pairs: number
  matches: number
}

const bedName = (bed: Bed): string => (bed === 0 ? 'esquerdo' : 'direito')

export const useGardenStore = defineStore('garden', () => {
  const journal = useJournalStore()
  const wallet = useWalletStore()
  const isOpen = ref(false)
  const completed = ref<string[]>(load())
  const levelIndex = ref(0)
  const levelDone = ref(false)
  const message = ref('')
  const tone = ref<Tone>('neutral')
  /** Sobe a cada resposta, para o som reagir mesmo quando o texto se repete. */
  const tick = ref(0)
  /** Quantas ganhas ao concluir a etapa atual agora (0 se já tinha concluído antes). */
  const earned = ref(0)
  let random: Random = createRng(Date.now())

  // Passo 1: tomate em superposição.
  const seen = ref<Bed | undefined>()
  const harvested = ref(0)
  const confirms = ref(0)
  // Passo 2: pares.
  const rows = ref<Record<Row, RowTally>>({
    comum: { pairs: 0, matches: 0 },
    gemea: { pairs: 0, matches: 0 },
  })
  const lastPair = ref<{ row: Row; result: PairResult } | undefined>()
  // Passos 3 e 4: no ponto e barraca.
  const picks = ref(MIN_PICK)
  const lastRipe = ref<number | undefined>()
  const jars = ref(0)
  const rounds = ref(0)
  const profit = ref(0)

  const level = computed<GardenLevel | undefined>(() => LEVELS.at(levelIndex.value))
  const done = computed(() => LEVELS.every((l) => completed.value.includes(l.id)))
  const firstOpen = computed(() => {
    const index = LEVELS.findIndex((l) => !completed.value.includes(l.id))
    return index === -1 ? LEVELS.length - 1 : index
  })
  const maxPicks = computed(() => (level.value?.kind === 'stall' ? MAX_PICK_STALL : MAX_PICK_FARM))

  function say(text: string, next: Tone): void {
    message.value = text
    tone.value = next
    tick.value++
  }

  function resetLevel(): void {
    seen.value = undefined
    harvested.value = 0
    confirms.value = 0
    rows.value = { comum: { pairs: 0, matches: 0 }, gemea: { pairs: 0, matches: 0 } }
    lastPair.value = undefined
    picks.value = MIN_PICK
    lastRipe.value = undefined
    jars.value = 0
    rounds.value = 0
    profit.value = 0
    message.value = ''
    tone.value = 'neutral'
    levelDone.value = false
    earned.value = 0
  }

  function complete(): void {
    const current = level.value
    if (!current) return
    levelDone.value = true
    if (completed.value.includes(current.id)) return
    completed.value.push(current.id)
    save(completed.value)
    earned.value = current.reward
    wallet.earn(current.reward)
    if (current.card !== undefined) journal.collect(current.card)
    if (done.value) journal.collect(FINAL_CARD)
  }

  function open(): void {
    levelIndex.value = done.value ? REPEAT_INDEX : firstOpen.value
    resetLevel()
    isOpen.value = true
  }

  function close(): void {
    isOpen.value = false
  }

  function select(index: number): void {
    if (index < 0 || index > firstOpen.value || index >= LEVELS.length) return
    levelIndex.value = index
    resetLevel()
  }

  /** Passo 1: olha o tomate. Ele deixa de estar nos dois canteiros e aparece em um. */
  function look(): void {
    if (level.value?.kind !== 'collapse' || levelDone.value || seen.value !== undefined) return
    seen.value = lookAtTomato(random)
    say(
      `O tomate apareceu no canteiro ${bedName(seen.value)}. Dá para olhar de novo e conferir.`,
      'neutral',
    )
  }

  /** Passo 1: olha outra vez. O resultado é o mesmo, porque o tomate já "escolheu" o lugar. */
  function lookAgain(): void {
    if (level.value?.kind !== 'collapse' || levelDone.value || seen.value === undefined) return
    confirms.value++
    say(
      `Olhou de novo e o tomate continua no canteiro ${bedName(seen.value)}. Depois de medir, ele fica onde está.`,
      'good',
    )
  }

  /** Passo 1: colhe um canteiro. Sem olhar antes, é um palpite: a medição acontece na colheita. */
  function harvest(bed: Bed): void {
    if (level.value?.kind !== 'collapse' || levelDone.value) return
    const where = seen.value ?? lookAtTomato(random)
    seen.value = undefined
    if (where === bed) {
      harvested.value++
      if (harvested.value >= TOMATOES_TO_HARVEST) {
        say(
          `Tomate colhido! Eram ${String(TOMATOES_TO_HARVEST)}: antes de olhar, cada um estava nos dois canteiros.`,
          'good',
        )
        complete()
      } else {
        say(`Tomate colhido! ${String(harvested.value)} de ${String(TOMATOES_TO_HARVEST)}.`, 'good')
      }
    } else {
      say(`Nada ali: o tomate estava no canteiro ${bedName(where)}. Olhar antes ajuda.`, 'bad')
    }
  }

  /** Passo 2: colhe um par de tomates de uma fileira. */
  function pair(row: Row): void {
    if (level.value?.kind !== 'twins' || levelDone.value) return
    if (rows.value[row].pairs >= PAIRS_PER_ROW) return
    const result = harvestPair(row, random)
    lastPair.value = { row, result }
    const tally = rows.value[row]
    tally.pairs++
    if (result.same) tally.matches++
    const { comum, gemea } = rows.value
    if (comum.pairs >= PAIRS_PER_ROW && gemea.pairs >= PAIRS_PER_ROW) {
      say(
        `Gêmeos: ${String(gemea.matches)} de ${String(gemea.pairs)} pares no mesmo canteiro. Comuns: ${String(comum.matches)} de ${String(comum.pairs)}. Emaranhados combinam sempre, sem ninguém avisar nada.`,
        'good',
      )
      complete()
      return
    }
    say(
      result.same ? 'Os dois caíram no mesmo canteiro.' : 'Os dois caíram em canteiros diferentes.',
      row === 'gemea' ? 'good' : 'neutral',
    )
  }

  /** Passos 3 e 4: quantos tomates colher na próxima rodada. */
  function setPicks(count: number): void {
    const kind = level.value?.kind
    if ((kind !== 'enough' && kind !== 'stall') || levelDone.value) return
    picks.value = Math.min(maxPicks.value, Math.max(MIN_PICK, Math.round(count)))
  }

  /** Passos 3 e 4: colhe `picks` tomates e vê se deu para encher um vidro. */
  function pick(): void {
    const kind = level.value?.kind
    if ((kind !== 'enough' && kind !== 'stall') || levelDone.value) return
    const count = picks.value
    if (kind === 'stall' && !wallet.spend(count * TOMATO_COST)) {
      say(
        `Faltam quantas: ${String(count)} tomates custam ${String(count * TOMATO_COST)}. Pesque um pouco ou colha menos.`,
        'bad',
      )
      return
    }
    const ripe = ripeCount(count, random)
    lastRipe.value = ripe
    rounds.value++
    const filled = ripe >= NEED
    if (filled) jars.value++
    if (kind === 'enough') {
      if (filled) {
        say(
          `${String(ripe)} no ponto de ${String(count)}. Vidro cheio! ${String(jars.value)} de ${String(JARS_TO_FILL)}.`,
          'good',
        )
        if (jars.value >= JARS_TO_FILL) {
          say(
            'Três vidros cheios. A chance de cada tomate é 75%, então 5 ou 6 tomates quase sempre bastam.',
            'good',
          )
          complete()
        }
      } else {
        say(
          `Só ${String(ripe)} no ponto de ${String(count)}. Faltou tomate: colha mais para ter chance de sobra.`,
          'bad',
        )
      }
      return
    }
    if (filled) wallet.earn(JAR_PRICE)
    const net = (filled ? JAR_PRICE : 0) - count * TOMATO_COST
    profit.value += net
    const sign = net >= 0 ? '+' : ''
    say(
      `${String(ripe)} no ponto de ${String(count)}. ${filled ? `Vidro vendido por ${String(JAR_PRICE)} quantas.` : 'Faltou tomate, e o vidro não saiu.'} Resultado: ${sign}${String(net)}.`,
      filled ? 'good' : 'bad',
    )
    if (rounds.value >= STALL_ROUNDS) {
      say(
        `${String(STALL_ROUNDS)} rodadas: ${profit.value >= 0 ? '+' : ''}${String(profit.value)} quantas no total. Colher 5 tomates costuma ser o melhor negócio.`,
        profit.value >= 0 ? 'good' : 'neutral',
      )
      complete()
    }
  }

  /** Depois de vencer a etapa: segue para a próxima ou, na barraca, começa outra rodada de 5. */
  function next(): void {
    if (!levelDone.value) return
    if (levelIndex.value + 1 < LEVELS.length) levelIndex.value++
    resetLevel()
  }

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
    levelDone,
    message,
    tone,
    tick,
    earned,
    seen,
    harvested,
    confirms,
    rows,
    lastPair,
    picks,
    maxPicks,
    lastRipe,
    jars,
    rounds,
    profit,
    done,
    open,
    close,
    select,
    look,
    lookAgain,
    harvest,
    pair,
    setPicks,
    pick,
    next,
    clearProgress,
    setRandom,
  }
})
