import { createRng, type Random } from '@ondara/quantum'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import { beat, biteAt, combined } from '../fishing'
import {
  AMPLITUDE_MARGIN,
  COOLDOWN,
  FINAL_CARD,
  LEVELS,
  PHASE_TARGETS,
  REPEAT_INDEX,
  START_PHASE,
  THREE_TARGETS,
  type FishingLevel,
} from '../levels'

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

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))
const snap = (degrees: number): number => clamp(Math.round(degrees / 5) * 5, 0, 360)

export const useFishingStore = defineStore('fishing', () => {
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

  // Etapas de fase (duas e três ondas).
  const phases = ref<number[]>([START_PHASE])
  const targetIndex = ref(0)
  // Etapas de pesca.
  const t = ref(0)
  const period = ref(3)
  const cooldown = ref(0)
  const catches = ref(0)
  const misses = ref(0)
  const lastCatch = ref(false)

  const level = computed<FishingLevel | undefined>(() => LEVELS.at(levelIndex.value))
  const done = computed(() => LEVELS.every((l) => completed.value.includes(l.id)))
  const firstOpen = computed(() => {
    const index = LEVELS.findIndex((l) => !completed.value.includes(l.id))
    return index === -1 ? LEVELS.length - 1 : index
  })
  /** Soma das ondas, em %, para as etapas de fase. */
  const amplitude = computed(() => {
    const kind = level.value?.kind
    if (kind === 'phase') return Math.round(combined([0, ...phases.value]) * 100)
    if (kind === 'three') return Math.round(combined([0, ...phases.value]) * 100)
    return 0
  })
  const goalAmplitude = computed(() => {
    const kind = level.value?.kind
    if (kind === 'phase') return PHASE_TARGETS.at(targetIndex.value)?.amplitude
    if (kind === 'three') return THREE_TARGETS.at(targetIndex.value)?.amplitude
    return undefined
  })
  /** Quanto a onda do peixe bate com a da linha agora (0 a 1). */
  const beatNow = computed(() => beat(t.value, period.value))
  const biting = computed(() => biteAt(t.value, period.value))

  function say(text: string, next: Tone): void {
    message.value = text
    tone.value = next
    tick.value++
  }

  function resetLevel(): void {
    const kind = level.value?.kind
    phases.value = kind === 'three' ? [START_PHASE, START_PHASE + 180] : [START_PHASE]
    targetIndex.value = 0
    period.value = 2.4 + random() * 1.2
    t.value = random() * period.value
    cooldown.value = 0
    catches.value = 0
    misses.value = 0
    lastCatch.value = false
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

  /** Etapas de fase: gira a fase da onda `which` (0 é a B, 1 a C). */
  function setPhase(which: number, degrees: number): void {
    const kind = level.value?.kind
    if ((kind !== 'phase' && kind !== 'three') || levelDone.value) return
    if (which < 0 || which >= phases.value.length) return
    phases.value = phases.value.map((phase, i) => (i === which ? snap(degrees) : phase))
  }

  /** Etapas de fase: confere se a soma bate com a pedida. */
  function lock(): void {
    const kind = level.value?.kind
    const goal = goalAmplitude.value
    if ((kind !== 'phase' && kind !== 'three') || levelDone.value || goal === undefined) return
    if (Math.abs(amplitude.value - goal) > AMPLITUDE_MARGIN) {
      say(
        `A soma está em ${String(amplitude.value)}%, e o pedido é ${String(goal)}%. Mexa nas fases.`,
        'bad',
      )
      return
    }
    const total = kind === 'phase' ? PHASE_TARGETS.length : THREE_TARGETS.length
    if (targetIndex.value + 1 < total) {
      targetIndex.value++
      const next =
        kind === 'phase'
          ? PHASE_TARGETS.at(targetIndex.value)?.amplitude
          : THREE_TARGETS.at(targetIndex.value)?.amplitude
      say(`Isso! Agora leve a soma para ${String(next)}%.`, 'good')
    } else {
      say(
        kind === 'phase'
          ? 'Crista com crista soma, crista com vale cancela. É a interferência.'
          : 'Três ondas igualmente defasadas se cancelam, e em fase somam tudo.',
        'good',
      )
      complete()
    }
  }

  /** Etapas de pesca: o tempo corre (chamado a cada quadro, em segundos). */
  function advance(dt: number): void {
    const kind = level.value?.kind
    if (kind !== 'timing' || levelDone.value || !isOpen.value) return
    t.value += dt
    if (cooldown.value > 0) cooldown.value = Math.max(0, cooldown.value - dt)
  }

  /** Etapas de pesca: puxa a linha agora. */
  function pull(): void {
    const current = level.value
    if (current?.kind !== 'timing' || levelDone.value || cooldown.value > 0) return
    if (biteAt(t.value, period.value)) {
      catches.value++
      lastCatch.value = true
      if (current.perCatch > 0) wallet.earn(current.perCatch)
      if (catches.value >= current.catches) {
        say('Peixe! E essa foi a última. Esperar o pico da onda sempre compensa.', 'good')
        complete()
      } else {
        say(`Peixe! ${String(catches.value)} de ${String(current.catches)}.`, 'good')
      }
    } else {
      misses.value++
      lastCatch.value = false
      cooldown.value = COOLDOWN
      say('Fora de hora: as ondas estavam em desencontro e o peixe fugiu. Espere o pico.', 'bad')
    }
  }

  /** Depois de vencer a etapa: segue para a próxima ou, na pescaria, começa outra rodada. */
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
    phases,
    targetIndex,
    amplitude,
    goalAmplitude,
    t,
    period,
    cooldown,
    catches,
    misses,
    lastCatch,
    beatNow,
    biting,
    done,
    open,
    close,
    select,
    setPhase,
    lock,
    advance,
    pull,
    next,
    clearProgress,
    setRandom,
  }
})
