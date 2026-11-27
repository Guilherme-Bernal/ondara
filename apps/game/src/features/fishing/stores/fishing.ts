import { createRng, type Random } from '@ondara/quantum'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'

import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import { FINAL_CARD, LEVELS, REPEAT_INDEX, type FishingLevel } from '../levels'
import {
  createSim,
  frequencyHint,
  step,
  threshold,
  tune,
  tuning,
  type FishConfig,
  type Sim,
} from '../sim'

/** Lê o estado atual (o TypeScript não sabe que `step` o altera). */
const statusOf = (current: Sim): Sim['status'] => current.status

const STORAGE_KEY = 'ondara:fishing'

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
export type PhaseInput = -1 | 0 | 1

/** O que a tela mostra a cada quadro. */
export interface View {
  progress: number
  tension: number
  tuning: number
  threshold: number
  youFreq: number
  fishFreq: number
  status: Sim['status']
  hint: string
  /** Explica, em palavras, o que as ondas estão fazendo agora. */
  caption: string
}

const EMPTY_VIEW: View = {
  progress: 0,
  tension: 0,
  tuning: 0,
  threshold: 0.9,
  youFreq: 0,
  fishFreq: 0,
  status: 'playing',
  hint: '',
  caption: '',
}

export const useFishingStore = defineStore('fishing', () => {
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
  /** Sobe a cada aviso, para o som reagir mesmo quando o texto se repete. */
  const tick = ref(0)
  /** Quantas ganhas ao concluir a etapa atual agora (0 se já tinha concluído antes). */
  const earned = ref(0)
  const fish = ref<readonly FishConfig[]>([])
  const fishIndex = ref(0)
  const catches = ref(0)
  const escapes = ref(0)
  /** A simulação do peixe atual. Não é reativa: a tela lê `view` a cada quadro. */
  const sim = shallowRef<Sim | undefined>()
  const view = ref<View>({ ...EMPTY_VIEW })
  let random: Random = createRng(Date.now())

  const level = computed<FishingLevel | undefined>(() => LEVELS.at(levelIndex.value))
  const done = computed(() => LEVELS.every((l) => completed.value.includes(l.id)))
  const firstOpen = computed(() => {
    const index = LEVELS.findIndex((l) => !completed.value.includes(l.id))
    return index === -1 ? LEVELS.length - 1 : index
  })
  const total = computed(() => fish.value.length)

  function say(text: string, next: Tone): void {
    message.value = text
    tone.value = next
    tick.value++
  }

  function hintFor(current: Sim): string {
    if (current.status !== 'playing') return ''
    const direction = frequencyHint(current)
    if (direction === 1) return '▲ Suba a frequência da linha (↑)'
    if (direction === -1) return '▼ Desça a frequência da linha (↓)'
    if (tuning(current) < threshold(current)) return '◀ ▶ Gire a fase até a soma crescer'
    return 'Segure assim!'
  }

  function captionFor(current: Sim): string {
    if (current.status === 'caught') return 'Peixe fisgado!'
    if (current.status === 'escaped') return 'A linha esticou demais e o peixe escapou.'
    const match = tuning(current)
    const sameFreq = frequencyHint(current) === 0
    if (match >= threshold(current)) {
      return 'Ondas em fase: crista com crista, a soma (branca) fica grande. Segure assim!'
    }
    if (!sameFreq) {
      return 'Frequências diferentes: as ondas entram e saem de fase, por isso a soma pulsa. Iguale com ↑ e ↓.'
    }
    if (match < 0.6) {
      return 'Ondas em oposição: crista com vale, uma anula a outra e a soma fica baixa. Gire a fase com ← e →.'
    }
    return 'Quase em fase! Ajuste um pouco mais com ← ou → até a soma crescer.'
  }

  function refresh(): void {
    const current = sim.value
    if (!current) {
      view.value = { ...EMPTY_VIEW }
      return
    }
    // Nas etapas finais a dica só aparece quando a linha começa a esticar.
    const showHint = levelIndex.value <= 1 || current.tension > 0.3
    view.value = {
      progress: current.progress,
      tension: current.tension,
      tuning: tuning(current),
      threshold: threshold(current),
      youFreq: current.youFreq,
      fishFreq: current.fishFreq,
      status: current.status,
      hint: showHint ? hintFor(current) : '',
      caption: captionFor(current),
    }
  }

  function startFish(assist = 0): void {
    const config = fish.value.at(fishIndex.value)
    sim.value = config ? createSim(config, random, assist) : undefined
    refresh()
  }

  function resetLevel(): void {
    const current = level.value
    fish.value = current ? current.fish(random) : []
    fishIndex.value = 0
    catches.value = 0
    escapes.value = 0
    levelDone.value = false
    introPage.value = current && current.intro.length > 0 ? 0 : -1
    earned.value = 0
    message.value = ''
    tone.value = 'neutral'
    startFish()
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

  function onCaught(): void {
    catches.value++
    const current = level.value
    if (current && current.perCatch > 0) wallet.earn(current.perCatch)
    if (catches.value >= total.value) {
      say(
        catches.value === 1
          ? 'Fisgou! Quando as ondas chegam em fase, a soma cresce e o peixe não escapa.'
          : `Todos os ${String(total.value)} peixes! Você sabe sintonizar ondas.`,
        'good',
      )
      complete()
    } else {
      say(
        `Peixe ${String(catches.value)} de ${String(total.value)}! Aperte Enter para o próximo.`,
        'good',
      )
    }
  }

  function onEscaped(): void {
    escapes.value++
    say(
      escapes.value >= 2
        ? 'O peixe escapou de novo. Vou deixar a linha mais folgada na próxima. Enter tenta outra vez.'
        : 'A linha esticou e o peixe escapou. Enter tenta outra vez, e fique de olho na sintonia.',
      'bad',
    )
  }

  /** Faz o tempo correr `dt` segundos, com a fase da linha girando conforme `input`. */
  function advance(dt: number, input: PhaseInput): void {
    const current = sim.value
    if (!isOpen.value || levelDone.value || introPage.value >= 0 || current?.status !== 'playing')
      return
    step(current, Math.min(dt, 0.1), input, random)
    const status = statusOf(current)
    if (status === 'caught') onCaught()
    else if (status === 'escaped') onEscaped()
    refresh()
  }

  /** Sobe (+1) ou desce (-1) a frequência da linha um degrau. */
  function tuneLine(direction: 1 | -1): void {
    const current = sim.value
    if (!current || levelDone.value || introPage.value >= 0) return
    if (tune(current, direction)) refresh()
  }

  /** Enter: segue para o próximo peixe, tenta o mesmo de novo ou vai para a próxima etapa. */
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
    const current = sim.value
    if (current?.status === 'caught') {
      fishIndex.value++
      escapes.value = 0
      message.value = ''
      tone.value = 'neutral'
      startFish()
    } else if (current?.status === 'escaped') {
      message.value = ''
      tone.value = 'neutral'
      startFish(escapes.value)
    }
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
    fishIndex,
    catches,
    escapes,
    total,
    sim,
    view,
    done,
    open,
    close,
    select,
    advance,
    tuneLine,
    proceed,
    showIntro,
    clearProgress,
    setRandom,
  }
})
