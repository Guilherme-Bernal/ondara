import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

import { audio } from '../index'

const STORAGE_KEY = 'ondara:audio'
const DEFAULT_MUSIC = 0.6
const DEFAULT_SFX = 0.8
/** Quanto a música abaixa (multiplicador) enquanto o jogo está pausado. */
const DUCK = 0.35

interface Saved {
  readonly music: number
  readonly sfx: number
  readonly muted: boolean
}

const clamp = (value: number): number => Math.min(1, Math.max(0, value))

function load(): Saved {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (typeof raw !== 'object' || raw === null) throw new Error('vazio')
    const { music, sfx, muted } = raw as Record<string, unknown>
    return {
      music: typeof music === 'number' ? clamp(music) : DEFAULT_MUSIC,
      sfx: typeof sfx === 'number' ? clamp(sfx) : DEFAULT_SFX,
      muted: muted === true,
    }
  } catch {
    return { music: DEFAULT_MUSIC, sfx: DEFAULT_SFX, muted: false }
  }
}

function save(value: Saved): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    // Sem armazenamento: as configurações só valem nesta sessão.
  }
}

export const useAudioStore = defineStore('audio', () => {
  const saved = load()
  const musicVolume = ref(saved.music)
  const sfxVolume = ref(saved.sfx)
  const muted = ref(saved.muted)
  /** Música mais baixa (jogo pausado). */
  const ducked = ref(false)
  /** O navegador já liberou o som. */
  const unlocked = ref(audio.unlocked)
  audio.onUnlock(() => {
    unlocked.value = true
  })

  const levels = computed(() => ({
    music: muted.value ? 0 : musicVolume.value * (ducked.value ? DUCK : 1),
    sfx: muted.value ? 0 : sfxVolume.value,
  }))

  function setMusicVolume(value: number): void {
    musicVolume.value = clamp(value)
  }

  function setSfxVolume(value: number): void {
    sfxVolume.value = clamp(value)
  }

  function toggleMute(): void {
    muted.value = !muted.value
  }

  watch(
    levels,
    (next) => {
      audio.setLevels(next)
    },
    { immediate: true },
  )
  watch([musicVolume, sfxVolume, muted], () => {
    save({ music: musicVolume.value, sfx: sfxVolume.value, muted: muted.value })
  })

  return {
    musicVolume,
    sfxVolume,
    muted,
    ducked,
    unlocked,
    levels,
    setMusicVolume,
    setSfxVolume,
    toggleMute,
  }
})
