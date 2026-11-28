import { createRng, type Random } from '@ondara/quantum'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useJournalStore } from '../../journal/stores/journal'
import { letterOf, toggled, valueOf } from '../bits'
import { REDUNDANCIES, toBits, transmit, type Redundancy, type Transmission } from '../channel'
import { LEVELS, MESSAGE_BYTES, type BitLevel } from '../levels'
import {
  check,
  evaluate,
  GATE_RULE,
  lampsOf,
  slotsOf,
  switchesOf,
  type GateKind,
  type Puzzle,
  type Row,
} from '../logic'

const STORAGE_KEY = 'ondara:binary'
/** Desfoque (em px) do mapa antes de concluir qualquer etapa. */
export const MAX_BLUR = 14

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

const bit = (on: boolean): string => (on ? '1' : '0')

/** A primeira combinação que falhou, em palavras: "com A = 0 e B = 1, SOMA deveria ser 1 e ficou 0". */
function describeFailure(puzzle: Puzzle, rows: readonly Row[]): string {
  const row = rows.find((r) => !r.ok)
  if (!row) return ''
  const switches = switchesOf(puzzle)
  const lamps = lampsOf(puzzle)
  const inputs = switches.map((s, i) => `${s.label} = ${bit(row.inputs.at(i) === true)}`).join(', ')
  const wrong = lamps
    .map((lamp, i) => ({ lamp, want: row.expected.at(i) === true, got: row.got.at(i) === true }))
    .filter((entry) => entry.want !== entry.got)
    .map((entry) => `${entry.lamp.label} deveria ser ${bit(entry.want)} e ficou ${bit(entry.got)}`)
    .join('; ')
  return `Com ${inputs}, ${wrong}.`
}

export const useBinaryStore = defineStore('binary', () => {
  const isOpen = ref(false)
  const completed = ref<string[]>(load())
  const levelIndex = ref(0)
  /** Página da explicação em exibição (-1 = jogando). */
  const introPage = ref(-1)
  /** O que o Shannon diz sobre a última jogada. */
  const message = ref('')
  const tone = ref<Tone>('neutral')
  /** Sobe a cada jogada com resposta, para o som reagir mesmo quando o texto se repete. */
  const tick = ref(0)
  /** A etapa foi vencida e espera o jogador seguir em frente. */
  const levelDone = ref(false)
  // Etapas de contar em binário
  const bits = ref<number[]>([])
  const targetIndex = ref(0)
  // Etapas de portas
  const puzzleIndex = ref(0)
  const inputs = ref<boolean[]>([])
  const choices = ref<Partial<Record<string, GateKind>>>({})
  const slotIndex = ref(0)
  const report = ref<Row[] | undefined>()
  const puzzleSolved = ref(false)
  // Etapa do canal com ruído
  const delivered = ref(0)
  const copies = ref<Redundancy>(1)
  const transmission = ref<Transmission | undefined>()
  let random: Random = createRng(Date.now())

  const level = computed<BitLevel | undefined>(() => LEVELS.at(levelIndex.value))
  const puzzle = computed<Puzzle | undefined>(() => level.value?.puzzles.at(puzzleIndex.value))
  const value = computed(() => valueOf(bits.value))
  const target = computed(() => level.value?.targets.at(targetIndex.value))
  const done = computed(() => LEVELS.every((l) => completed.value.includes(l.id)))
  /** Primeira etapa ainda não concluída (ou a última, se todas estiverem). */
  const firstOpen = computed(() => {
    const index = LEVELS.findIndex((l) => !completed.value.includes(l.id))
    return index === -1 ? LEVELS.length - 1 : index
  })
  const blur = computed(() => MAX_BLUR * (1 - completed.value.length / LEVELS.length))
  /** O sinal em cada peça do circuito atual, com os interruptores e portas escolhidos. */
  const values = computed(() =>
    puzzle.value ? evaluate(puzzle.value, choices.value, inputs.value) : {},
  )
  const slots = computed(() => (puzzle.value ? slotsOf(puzzle.value) : []))
  /** O byte da rodada atual do canal. */
  const byte = computed(() => MESSAGE_BYTES.at(delivered.value))
  const letter = computed(() => letterOf(byte.value ?? 0))

  function say(text: string, next: Tone): void {
    message.value = text
    tone.value = next
    tick.value++
  }

  function resetPuzzle(): void {
    const current = puzzle.value
    inputs.value = Array.from({ length: current ? switchesOf(current).length : 0 }, () => false)
    choices.value = {}
    slotIndex.value = 0
    report.value = undefined
    puzzleSolved.value = false
  }

  function resetLevel(): void {
    const current = level.value
    bits.value = Array.from({ length: current?.bits ?? 0 }, () => 0)
    targetIndex.value = 0
    puzzleIndex.value = 0
    delivered.value = 0
    copies.value = 1
    transmission.value = undefined
    message.value = ''
    tone.value = 'neutral'
    levelDone.value = false
    introPage.value = 0
    resetPuzzle()
  }

  function complete(): void {
    const current = level.value
    if (!current) return
    levelDone.value = true
    if (!completed.value.includes(current.id)) {
      completed.value.push(current.id)
      save(completed.value)
    }
    if (current.card !== undefined) useJournalStore().collect(current.card)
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

  /** Avança a explicação; na última página começa o jogo. */
  function nextIntro(): void {
    if (introPage.value < 0) return
    const pages = level.value?.lesson.length ?? 0
    introPage.value = introPage.value + 1 < pages ? introPage.value + 1 : -1
  }

  /** Reabre a explicação da etapa. */
  function showIntro(): void {
    introPage.value = 0
  }

  const playing = (): boolean => introPage.value < 0 && !levelDone.value

  /** Vira o interruptor `index`: contar em binário ou experimentar um circuito. */
  function toggle(index: number): void {
    const current = level.value
    if (!current || introPage.value >= 0) return
    if (current.kind === 'logic') {
      if (index < 0 || index >= inputs.value.length) return
      inputs.value = inputs.value.map((on, i) => (i === index ? !on : on))
      if (!puzzleSolved.value) report.value = undefined
      return
    }
    if (current.kind !== 'drive' || levelDone.value) return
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

  function selectSlot(index: number): void {
    if (index >= 0 && index < slots.value.length) slotIndex.value = index
  }

  /** Coloca uma porta no encaixe `slotId`. */
  function choose(slotId: string, kind: GateKind): void {
    if (!playing() || level.value?.kind !== 'logic' || puzzleSolved.value) return
    const slot = slots.value.find((s) => s.id === slotId)
    if (!slot?.choices.includes(kind)) return
    choices.value = { ...choices.value, [slotId]: kind }
    slotIndex.value = slots.value.indexOf(slot)
    report.value = undefined
    say(GATE_RULE[kind], 'neutral')
  }

  /** Passa para a próxima porta (ou a anterior, com -1) do encaixe escolhido. */
  function cycleGate(step = 1): void {
    const slot = slots.value.at(slotIndex.value)
    if (!slot) return
    const current = choices.value[slot.id]
    const at = current === undefined ? (step > 0 ? -1 : 0) : slot.choices.indexOf(current)
    const size = slot.choices.length
    const next = slot.choices.at((at + step + size) % size)
    if (next) choose(slot.id, next)
  }

  /** Clique num bloco da bancada 3D: interruptor vira, porta troca. */
  function pick(id: string): void {
    const current = puzzle.value
    if (current) {
      const switchIndex = switchesOf(current).findIndex((s) => s.id === id)
      if (switchIndex >= 0) {
        toggle(switchIndex)
        return
      }
      const slot = slots.value.findIndex((s) => s.id === id)
      if (slot >= 0) {
        slotIndex.value = slot
        cycleGate(1)
      }
      return
    }
    if (level.value?.kind === 'drive') {
      const index = Number(id.replace('bit', ''))
      if (Number.isInteger(index)) toggle(index)
    }
  }

  /** Roda todas as combinações de entrada no circuito e confere com a tabela da verdade. */
  function test(): void {
    const current = puzzle.value
    const lvl = level.value
    if (!current || !lvl || !playing() || puzzleSolved.value) return
    if (slots.value.some((slot) => choices.value[slot.id] === undefined)) {
      say('Ainda há encaixes vazios. Escolha uma porta em cada um antes de testar.', 'bad')
      return
    }
    const rows = check(current, choices.value)
    report.value = rows
    if (rows.every((row) => row.ok)) {
      puzzleSolved.value = true
      const last = puzzleIndex.value + 1 >= lvl.puzzles.length
      say(
        last
          ? 'Passou em todas as combinações! Etapa concluída.'
          : 'Passou em todas as combinações! Circuito certo.',
        'good',
      )
      if (last) complete()
    } else {
      const wrong = rows.filter((row) => !row.ok).length
      say(
        `Falhou em ${String(wrong)} de ${String(rows.length)} combinações. ${describeFailure(current, rows)} Troque uma porta e teste de novo.`,
        'bad',
      )
    }
  }

  function setCopies(next: Redundancy): void {
    if (REDUNDANCIES.includes(next) && !transmission.value) copies.value = next
  }

  /** Manda a letra da rodada pelo canal ruidoso e mostra o que aconteceu. */
  function send(): void {
    const current = level.value
    const goal = byte.value
    if (current?.kind !== 'channel' || !playing() || transmission.value || goal === undefined)
      return
    const result = transmit(toBits(goal), copies.value, random)
    transmission.value = result
    const wanted = String.fromCharCode(goal)
    const got = valueOf(result.decoded)
    if (result.ok) {
      delivered.value++
      say(
        result.copies === 1
          ? 'Sorte! Dessa vez o ruído não estragou nada, mas o canal é assim: sem proteção, o erro aparece.'
          : `O ruído virou 2 bits, mas a votação desfez o estrago. Chegou o ${wanted}!`,
        'good',
      )
      if (delivered.value >= MESSAGE_BYTES.length) complete()
    } else if (result.copies === 1) {
      const shown = letterOf(got) === '' ? `o número ${String(got)}` : `a letra ${letterOf(got)}`
      say(
        `Chegou ${shown} em vez de ${wanted}. O ruído virou 2 bits e nada protege a mensagem. Mande de novo com repetição (3×).`,
        'bad',
      )
    } else {
      say(
        `Azar: o ruído acertou 2 cópias do mesmo bit e a votação perdeu. Isso é raro, mas acontece. Mande de novo.`,
        'bad',
      )
    }
  }

  /** Depois de vencer a etapa: segue para a próxima (ou termina o desafio). */
  function next(): void {
    if (introPage.value >= 0) return
    if (levelDone.value) {
      if (levelIndex.value + 1 < LEVELS.length) {
        levelIndex.value++
        resetLevel()
      } else {
        levelDone.value = false
        message.value = ''
      }
    } else if (transmission.value) {
      transmission.value = undefined
      message.value = ''
    } else if (puzzleSolved.value) {
      puzzleIndex.value++
      resetPuzzle()
      message.value = ''
    }
  }

  /** O que a tecla Enter faz agora. */
  function confirm(): void {
    if (introPage.value >= 0) nextIntro()
    else if (levelDone.value || transmission.value || puzzleSolved.value) next()
    else if (level.value?.kind === 'logic') test()
    else if (level.value?.kind === 'channel') send()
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
    introPage,
    bits,
    value,
    target,
    targetIndex,
    puzzleIndex,
    puzzle,
    inputs,
    choices,
    slots,
    slotIndex,
    values,
    report,
    puzzleSolved,
    delivered,
    byte,
    letter,
    copies,
    transmission,
    message,
    tone,
    tick,
    levelDone,
    done,
    firstOpen,
    blur,
    open,
    close,
    select,
    nextIntro,
    showIntro,
    toggle,
    selectSlot,
    choose,
    cycleGate,
    pick,
    test,
    setCopies,
    send,
    next,
    confirm,
    clearProgress,
    setRandom,
  }
})
