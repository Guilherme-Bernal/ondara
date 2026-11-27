import { createRng, type Random } from '@ondara/quantum'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import { harvestPair, lookAtTomato, RIPE_CHANCE, type Bed, type Row } from '../garden'
import {
  CUSTOMERS,
  FAST_BONUS,
  FAST_LEFT,
  FINAL_CARD,
  JARS_TO_FILL,
  LEVELS,
  MAX_PICK,
  MIN_PICK,
  NEED,
  PAIRS_PER_ROW,
  PAIRS_RETRY,
  PAIRS_TO_LOOK,
  PATIENCE,
  PICK_SECONDS,
  PRICE,
  REPEAT_INDEX,
  SPOTS,
  TIME_LIMIT,
  TOMATOES_TO_HARVEST,
  type GardenLevel,
} from '../levels'

const STORAGE_KEY = 'ondara:garden'
/** Número de colunas de tomates na etapa 1 (3 por linha, 2 linhas). */
export const SPOT_COLUMNS = 3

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
export type Direction = 'left' | 'right' | 'up' | 'down'

/** Um tomate da etapa 1. `bed` fica indefinido enquanto ninguém olhou. */
export interface Spot {
  bed: Bed | undefined
  picked: boolean
}

/** Um par de tomates da etapa 2. */
export interface Pair {
  looked: boolean
  first: Bed
  second: Bed
}

/** Uma leva de tomates sendo colhida nas etapas 3 e 4. */
export interface Batch {
  readonly ripe: readonly boolean[]
  t: number
}

const bedName = (bed: Bed): string => (bed === 0 ? 'A (do sol)' : 'B (da sombra)')

export const useGardenStore = defineStore('garden', () => {
  const journal = useJournalStore()
  const wallet = useWalletStore()
  const isOpen = ref(false)
  const completed = ref<string[]>(load())
  const levelIndex = ref(0)
  const levelDone = ref(false)
  /** Página da explicação em exibição (-1 = jogando). O tempo fica parado enquanto ela aparece. */
  const introPage = ref(-1)
  const message = ref('')
  const tone = ref<Tone>('neutral')
  const tick = ref(0)
  const earned = ref(0)

  // Etapa 1.
  const spots = ref<Spot[]>([])
  const cursor = ref(0)
  const harvested = ref(0)
  const rechecks = ref(0)
  // Etapa 2.
  const rows = ref<{ kind: Row; pairs: Pair[] }[]>([])
  const twinRow = ref<0 | 1>(0)
  const pairRow = ref(0)
  const pairCol = ref(0)
  const needLooked = ref(PAIRS_TO_LOOK)
  // Etapas 3 e 4.
  const picks = ref(4)
  const batch = ref<Batch | undefined>()
  const jars = ref(0)
  const timeLeft = ref(TIME_LIMIT)
  const failed = ref(false)
  const customer = ref(0)
  const patience = ref(PATIENCE)
  const served = ref(0)
  const left = ref(0)
  const paid = ref(0)
  let random: Random = createRng(Date.now())

  const level = computed<GardenLevel | undefined>(() => LEVELS.at(levelIndex.value))
  const done = computed(() => LEVELS.every((l) => completed.value.includes(l.id)))
  const firstOpen = computed(() => {
    const index = LEVELS.findIndex((l) => !completed.value.includes(l.id))
    return index === -1 ? LEVELS.length - 1 : index
  })
  const playing = computed(() => introPage.value < 0 && !levelDone.value && !failed.value)
  const lookedInRow = (row: number): number =>
    rows.value.at(row)?.pairs.filter((pair) => pair.looked).length ?? 0
  const sameInRow = (row: number): number =>
    rows.value.at(row)?.pairs.filter((pair) => pair.looked && pair.first === pair.second).length ??
    0
  const canAnswer = computed(
    () =>
      playing.value &&
      level.value?.kind === 'twins' &&
      lookedInRow(0) >= needLooked.value &&
      lookedInRow(1) >= needLooked.value,
  )

  function say(text: string, next: Tone): void {
    message.value = text
    tone.value = next
    tick.value++
  }

  function replant(): void {
    spots.value = Array.from({ length: SPOTS }, () => ({ bed: undefined, picked: false }))
  }

  function resetLevel(): void {
    levelDone.value = false
    failed.value = false
    earned.value = 0
    message.value = ''
    tone.value = 'neutral'
    const current = level.value
    introPage.value = current && current.intro.length > 0 ? 0 : -1
    replant()
    cursor.value = 0
    harvested.value = 0
    rechecks.value = 0
    needLooked.value = PAIRS_TO_LOOK
    twinRow.value = random() < 0.5 ? 0 : 1
    rows.value = [0, 1].map((index) => ({
      kind: (index === twinRow.value ? 'gemea' : 'comum') satisfies Row,
      pairs: Array.from({ length: PAIRS_PER_ROW }, () => ({ looked: false, first: 0, second: 0 })),
    }))
    pairRow.value = 0
    pairCol.value = 0
    picks.value = MIN_PICK
    batch.value = undefined
    jars.value = 0
    timeLeft.value = TIME_LIMIT
    customer.value = 0
    patience.value = PATIENCE
    served.value = 0
    left.value = 0
    paid.value = 0
  }

  function complete(): void {
    const current = level.value
    if (!current) return
    levelDone.value = true
    batch.value = undefined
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

  /** Move o cursor com as setas, conforme a etapa. */
  function move(direction: Direction): void {
    if (!playing.value) return
    const kind = level.value?.kind
    if (kind === 'collapse') {
      const row = Math.floor(cursor.value / SPOT_COLUMNS)
      const col = cursor.value % SPOT_COLUMNS
      const rowCount = SPOTS / SPOT_COLUMNS
      const nextCol = Math.min(
        SPOT_COLUMNS - 1,
        Math.max(0, col + (direction === 'right' ? 1 : direction === 'left' ? -1 : 0)),
      )
      const nextRow = Math.min(
        rowCount - 1,
        Math.max(0, row + (direction === 'down' ? 1 : direction === 'up' ? -1 : 0)),
      )
      cursor.value = nextRow * SPOT_COLUMNS + nextCol
    } else if (kind === 'twins') {
      pairCol.value = Math.min(
        PAIRS_PER_ROW - 1,
        Math.max(0, pairCol.value + (direction === 'right' ? 1 : direction === 'left' ? -1 : 0)),
      )
      pairRow.value = Math.min(
        1,
        Math.max(0, pairRow.value + (direction === 'down' ? 1 : direction === 'up' ? -1 : 0)),
      )
    } else if (kind === 'batch' || kind === 'stall') {
      if (batch.value) return
      if (direction === 'up') picks.value = Math.min(MAX_PICK, picks.value + 1)
      if (direction === 'down') picks.value = Math.max(MIN_PICK, picks.value - 1)
    }
  }

  /** Etapa 1: olha o tomate sob o cursor (a primeira vez mede, as outras só conferem). */
  function look(): void {
    const spot = spots.value.at(cursor.value)
    if (!playing.value || level.value?.kind !== 'collapse' || !spot || spot.picked) return
    if (spot.bed === undefined) {
      spot.bed = lookAtTomato(random)
      say(
        `Você olhou e o tomate apareceu no canteiro ${bedName(spot.bed)}. Antes de olhar, ele estava nos dois.`,
        'neutral',
      )
    } else {
      rechecks.value++
      say(
        `Olhou de novo: continua no canteiro ${bedName(spot.bed)}. Depois de medido, o resultado fica fixo.`,
        'good',
      )
    }
    replantIfStuck()
  }

  /** Etapa 1: colhe o tomate sob o cursor, se já foi visto no canteiro A. */
  function pick(): void {
    const spot = spots.value.at(cursor.value)
    if (!playing.value || level.value?.kind !== 'collapse' || !spot || spot.picked) return
    if (spot.bed === undefined) {
      say(
        'Esse tomate ainda está nos dois canteiros. Olhe primeiro (Enter) para ele aparecer em um só.',
        'bad',
      )
      return
    }
    if (spot.bed !== 0) {
      say(
        'Esse apareceu no canteiro B, e a Dona Fase só quer os do canteiro A. Olhe outro tomate.',
        'bad',
      )
      return
    }
    if (harvested.value + 1 >= TOMATOES_TO_HARVEST && rechecks.value === 0) {
      say(
        'Antes do último, olhe de novo um tomate que já foi visto (Enter nele) e confira que ele não muda.',
        'bad',
      )
      return
    }
    spot.picked = true
    harvested.value++
    if (harvested.value >= TOMATOES_TO_HARVEST) {
      say(
        'Três tomates colhidos! Olhar fixa o resultado: o que você mediu continua valendo.',
        'good',
      )
      complete()
    } else {
      say(`Colhido! ${String(harvested.value)} de ${String(TOMATOES_TO_HARVEST)}.`, 'good')
      replantIfStuck()
    }
  }

  /** Se não sobrou nenhuma chance de achar tomate no canteiro A, o vento embaralha a horta. */
  function replantIfStuck(): void {
    if (levelDone.value) return
    const canStillFindA = spots.value.some((s) => !s.picked && (s.bed === undefined || s.bed === 0))
    if (canStillFindA) return
    replant()
    say(
      'Um vento embaralhou a horta: todos os tomates voltaram a ficar nos dois canteiros. Olhe de novo.',
      'neutral',
    )
  }

  /** Etapa 2: olha o par sob o cursor. */
  function lookPair(): void {
    const row = rows.value.at(pairRow.value)
    const pair = row?.pairs.at(pairCol.value)
    if (!playing.value || level.value?.kind !== 'twins' || !row || !pair || pair.looked) return
    const result = harvestPair(row.kind, random)
    pair.first = result.first
    pair.second = result.second
    pair.looked = true
    say(
      result.same
        ? `Os dois tomates apareceram no mesmo canteiro: ${bedName(result.first)}.`
        : `Os dois ficaram em canteiros diferentes: ${bedName(result.first)} e ${bedName(result.second)}.`,
      'neutral',
    )
  }

  /** Etapa 2: o jogador aponta qual fileira é a gêmea (0 = de cima, 1 = de baixo). */
  function answerTwin(row: 0 | 1): void {
    if (!canAnswer.value) return
    const names = ['de cima', 'de baixo']
    if (row === twinRow.value) {
      say(
        `Isso! A fileira ${names[row] ?? ''} é a gêmea: combinou em ${String(sameInRow(row))} de ${String(lookedInRow(row))} pares. Isso é emaranhamento, resultados que andam juntos, e a outra combinou só ${String(sameInRow(1 - row))} de ${String(lookedInRow(1 - row))}.`,
        'good',
      )
      complete()
    } else {
      needLooked.value = Math.min(PAIRS_PER_ROW, needLooked.value + PAIRS_RETRY)
      say(
        `Não foi essa. Cima combinou em ${String(sameInRow(0))} de ${String(lookedInRow(0))}, baixo em ${String(sameInRow(1))} de ${String(lookedInRow(1))}. Na gêmea os tomates combinam sempre. Olhe mais pares e tente de novo.`,
        'bad',
      )
    }
  }

  /** Etapas 3 e 4: começa a colher `picks` tomates. */
  function harvest(): void {
    const kind = level.value?.kind
    if (!playing.value || (kind !== 'batch' && kind !== 'stall') || batch.value) return
    batch.value = {
      ripe: Array.from({ length: picks.value }, () => random() < RIPE_CHANCE),
      t: 0,
    }
  }

  function finishBatch(finished: Batch): void {
    batch.value = undefined
    const ripe = finished.ripe.filter(Boolean).length
    if (ripe >= NEED) {
      jars.value++
      say(
        `${String(ripe)} de ${String(finished.ripe.length)} no ponto: o molho deu certo!${ripe > NEED ? ' Os extras estragaram.' : ''}`,
        'good',
      )
    } else {
      say(
        `Só ${String(ripe)} de ${String(finished.ripe.length)} no ponto, e o vidro pede ${String(NEED)}: o molho desandou. Cada tomate tem 75% de chance, então colher poucos arrisca.`,
        'bad',
      )
    }
    const kind = level.value?.kind
    if (kind === 'batch' && jars.value >= JARS_TO_FILL) {
      say(
        `Os ${String(JARS_TO_FILL)} vidros estão prontos! Você escolheu quanto colher com a conta das chances.`,
        'good',
      )
      complete()
    } else if (kind === 'stall') serveCustomer()
  }

  /** Etapa 4: se há vidro pronto, entrega ao cliente da vez. */
  function serveCustomer(): void {
    if (jars.value <= 0 || levelDone.value) return
    jars.value--
    served.value++
    const bonus = patience.value >= FAST_LEFT ? FAST_BONUS : 0
    const pay = PRICE + bonus
    paid.value += pay
    wallet.earn(pay)
    say(
      bonus > 0
        ? `Cliente atendido rápido! +${String(pay)} quantas (com bônus).`
        : `Cliente atendido. +${String(pay)} quanta.`,
      'good',
    )
    nextCustomer()
  }

  function nextCustomer(): void {
    customer.value++
    patience.value = PATIENCE
    if (customer.value >= CUSTOMERS) {
      say(
        `Feira encerrada: ${String(served.value)} clientes atendidos, ${String(left.value)} foram embora. Você ganhou ${String(paid.value)} quantas.`,
        'good',
      )
      complete()
    }
  }

  /** Faz o tempo correr: colheita em andamento, relógio da etapa 3 e paciência dos clientes. */
  function advance(dt: number): void {
    if (!isOpen.value || !playing.value) return
    const step = Math.min(dt, 0.1)
    const kind = level.value?.kind
    if (kind !== 'batch' && kind !== 'stall') return
    const running = batch.value
    if (running) {
      running.t += step
      if (running.t >= running.ripe.length * PICK_SECONDS) finishBatch(running)
      if (levelDone.value) return
    }
    if (kind === 'batch') {
      timeLeft.value = Math.max(0, timeLeft.value - step)
      if (timeLeft.value <= 0 && jars.value < JARS_TO_FILL) {
        failed.value = true
        batch.value = undefined
        say(
          `O tempo acabou com ${String(jars.value)} de ${String(JARS_TO_FILL)} vidros. Tente de novo, e confira a tabela de chances para escolher quantos colher.`,
          'bad',
        )
      }
    } else {
      if (jars.value > 0) serveCustomer()
      if (levelDone.value) return
      patience.value = Math.max(0, patience.value - step)
      if (patience.value <= 0) {
        left.value++
        say('Um cliente cansou de esperar e foi embora.', 'bad')
        nextCustomer()
      }
    }
  }

  /** Enter: avança a explicação, faz a ação principal da etapa ou passa de etapa. */
  function proceed(): void {
    if (introPage.value >= 0) {
      const pages = level.value?.intro.length ?? 0
      introPage.value = introPage.value + 1 < pages ? introPage.value + 1 : -1
      return
    }
    if (levelDone.value) {
      if (levelIndex.value + 1 < LEVELS.length) levelIndex.value++
      resetLevel()
      return
    }
    if (failed.value) {
      resetLevel()
      introPage.value = -1
      return
    }
    const kind = level.value?.kind
    if (kind === 'collapse') look()
    else if (kind === 'twins') lookPair()
    else harvest()
  }

  /** Reabre a explicação da etapa (o jogo fica em pausa). */
  function showIntro(): void {
    if (!levelDone.value) introPage.value = 0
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
    introPage,
    message,
    tone,
    tick,
    earned,
    spots,
    cursor,
    harvested,
    rechecks,
    rows,
    pairRow,
    pairCol,
    needLooked,
    canAnswer,
    picks,
    batch,
    jars,
    timeLeft,
    failed,
    customer,
    patience,
    served,
    left,
    paid,
    playing,
    done,
    lookedInRow,
    sameInRow,
    open,
    close,
    select,
    move,
    look,
    pick,
    lookPair,
    answerTwin,
    harvest,
    advance,
    proceed,
    showIntro,
    clearProgress,
    setRandom,
  }
})
