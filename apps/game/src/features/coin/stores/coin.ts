import { createRng, type Random } from '@ondara/quantum'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import { chanceOfHeads, countHeads, flipFair, flipQuantum, type Face } from '../coin'
import {
  BET_ROUNDS,
  BIG_FLIPS,
  FINAL_CARD,
  GUESS_FLIPS,
  LEVELS,
  QUBIT_TARGETS,
  RANGES,
  SMALL_FLIPS,
  START_CHIPS,
  type CoinLevel,
} from '../levels'

const STORAGE_KEY = 'ondara:coin'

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

/** Margem (em pontos percentuais) aceita ao acertar a chance na moeda quântica. */
const CHANCE_MARGIN = 1.5

export const useCoinStore = defineStore('coin', () => {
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

  // Etapa 1 e 4: palpites.
  const flips = ref(0)
  const hits = ref(0)
  const lastFace = ref<Face | undefined>()
  const chips = ref(START_CHIPS)
  // Etapa 2: grandes números.
  const pick = ref<number | undefined>()
  const sample = ref<{ total: number; heads: number } | undefined>()
  // Etapa 3: moeda quântica.
  const degrees = ref(0)
  const targetIndex = ref(0)
  const tally = ref({ cara: 0, coroa: 0 })

  const level = computed<CoinLevel | undefined>(() => LEVELS.at(levelIndex.value))
  const done = computed(() => LEVELS.every((l) => completed.value.includes(l.id)))
  const firstOpen = computed(() => {
    const index = LEVELS.findIndex((l) => !completed.value.includes(l.id))
    return index === -1 ? LEVELS.length - 1 : index
  })
  const chance = computed(() => Math.round(chanceOfHeads(degrees.value) * 1000) / 10)
  const target = computed(() => QUBIT_TARGETS.at(targetIndex.value))

  function say(text: string, next: Tone): void {
    message.value = text
    tone.value = next
    tick.value++
  }

  function resetLevel(): void {
    flips.value = 0
    hits.value = 0
    lastFace.value = undefined
    chips.value = START_CHIPS
    pick.value = undefined
    sample.value = undefined
    degrees.value = 0
    targetIndex.value = 0
    tally.value = { cara: 0, coroa: 0 }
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
    if (done.value) journal.collect(FINAL_CARD)
  }

  function open(): void {
    levelIndex.value = done.value ? 0 : firstOpen.value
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

  /** Etapa 1: o jogador escolhe um lado e a moeda cai. */
  function guess(face: Face): void {
    if (level.value?.kind !== 'guess' || levelDone.value) return
    const result = flipFair(random)
    lastFace.value = result
    flips.value++
    const hit = result === face
    if (hit) hits.value++
    if (flips.value < GUESS_FLIPS) {
      say(hit ? `Deu ${result}. Acertou!` : `Deu ${result}. Errou.`, hit ? 'good' : 'bad')
      return
    }
    say(
      `Fim: você acertou ${String(hits.value)} de ${String(GUESS_FLIPS)}. Em média, metade das vezes, porque o resultado não dá para prever.`,
      'good',
    )
    complete()
  }

  /** Etapa 2: escolhe o intervalo de caras que espera ver em 100 lançamentos. */
  function choose(index: number): void {
    if (level.value?.kind !== 'law' || levelDone.value) return
    if (index < 0 || index >= RANGES.length) return
    pick.value = index
    message.value = ''
    tone.value = 'neutral'
  }

  /** Etapa 2: lança `count` moedas (10 ou 100) e mostra a porcentagem de caras. */
  function launch(count: number): void {
    if (level.value?.kind !== 'law' || levelDone.value) return
    if (count !== SMALL_FLIPS && count !== BIG_FLIPS) return
    const heads = countHeads(count, random)
    sample.value = { total: count, heads }
    const percent = (heads / count) * 100
    if (count === SMALL_FLIPS) {
      say(
        `Com 10 lançamentos deu ${String(percent)}% de caras. Repita e veja como varia bastante.`,
        'neutral',
      )
      return
    }
    const range = pick.value === undefined ? undefined : RANGES.at(pick.value)
    if (!range) {
      say(`Deu ${String(percent)}% de caras. Escolha antes um intervalo para apostar.`, 'bad')
      return
    }
    if (percent >= range.min && percent <= range.max) {
      say(
        `Deu ${String(percent)}% de caras, dentro do seu palpite. Com muitos lançamentos o resultado fica perto de 50%.`,
        'good',
      )
      complete()
    } else {
      say(
        `Deu ${String(percent)}% de caras, fora do seu palpite. Com 100 lançamentos de moeda justa, quase sempre fica perto de 50%. Tente de novo.`,
        'bad',
      )
    }
  }

  /** Etapa 3: gira o ângulo do qubit (0° a 180°). */
  function setDegrees(value: number): void {
    if (level.value?.kind !== 'qubit' || levelDone.value) return
    degrees.value = Math.min(180, Math.max(0, Math.round(value)))
  }

  /** Etapa 3: lança a moeda quântica (mede o qubit) com o ângulo atual. */
  function flipQuantumCoin(): void {
    if (level.value?.kind !== 'qubit' || levelDone.value) return
    const face = flipQuantum(degrees.value, random)
    lastFace.value = face
    tally.value = { ...tally.value, [face]: tally.value[face] + 1 }
    say(
      `Mediu ${face}. Com a chance de ${String(chance.value)}% de cara, é só um sorteio.`,
      'neutral',
    )
  }

  /** Etapa 3: confere se a chance bate com a pedida e passa para a próxima. */
  function lock(): void {
    const goal = target.value
    if (level.value?.kind !== 'qubit' || levelDone.value || !goal) return
    if (Math.abs(chance.value - goal.chance) > CHANCE_MARGIN) {
      say(
        `Essa moeda tem ${String(chance.value)}% de cara, e o pedido é ${String(goal.chance)}%. Gire o ângulo.`,
        'bad',
      )
      return
    }
    if (targetIndex.value + 1 < QUBIT_TARGETS.length) {
      targetIndex.value++
      tally.value = { cara: 0, coroa: 0 }
      lastFace.value = undefined
      say(`Isso! Agora deixe a chance de cara em ${String(target.value.chance)}%.`, 'good')
    } else {
      say(
        'Você controla as chances do qubit. Esse é o ponto de partida de um computador quântico.',
        'good',
      )
      complete()
    }
  }

  /** Etapa 4: aposta 1 ficha numa moeda justa. */
  function bet(face: Face): void {
    if (level.value?.kind !== 'bet' || levelDone.value || chips.value <= 0) return
    const result = flipFair(random)
    lastFace.value = result
    flips.value++
    const hit = result === face
    chips.value += hit ? 1 : -1
    const text = `Deu ${result}. ${hit ? 'Ganhou 1 ficha.' : 'Perdeu 1 ficha.'}`
    if (flips.value < BET_ROUNDS && chips.value > 0) {
      say(text, hit ? 'good' : 'bad')
      return
    }
    say(
      `${text} Depois de ${String(flips.value)} rodadas: ${String(chips.value)} fichas. A conta esperada é zero: jogo justo não dá lucro.`,
      'good',
    )
    complete()
  }

  /** Depois de vencer a etapa: segue para a próxima ou fecha ao terminar. */
  function next(): void {
    if (!levelDone.value) return
    if (levelIndex.value + 1 < LEVELS.length) {
      levelIndex.value++
      resetLevel()
    } else {
      close()
    }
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
    flips,
    hits,
    lastFace,
    chips,
    pick,
    sample,
    degrees,
    chance,
    target,
    targetIndex,
    tally,
    done,
    open,
    close,
    select,
    guess,
    choose,
    launch,
    setDegrees,
    flipQuantumCoin,
    lock,
    bet,
    next,
    clearProgress,
    setRandom,
  }
})
