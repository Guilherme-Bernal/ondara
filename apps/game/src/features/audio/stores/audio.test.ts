import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { useAudioStore } from './audio'

describe('useAudioStore', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('começa com volumes padrão e som ligado', () => {
    const store = useAudioStore()
    expect(store.muted).toBe(false)
    expect(store.levels.music).toBeGreaterThan(0)
    expect(store.levels.sfx).toBeGreaterThan(0)
  })

  it('mudo zera música e efeitos, e a pausa abaixa só a música', () => {
    const store = useAudioStore()
    const { music, sfx } = store.levels
    store.ducked = true
    expect(store.levels.music).toBeLessThan(music)
    expect(store.levels.sfx).toBe(sfx)
    store.toggleMute()
    expect(store.levels).toEqual({ music: 0, sfx: 0 })
    store.toggleMute()
    expect(store.levels.sfx).toBe(sfx)
  })

  it('segura os volumes entre 0 e 1', () => {
    const store = useAudioStore()
    store.setMusicVolume(5)
    store.setSfxVolume(-2)
    expect(store.musicVolume).toBe(1)
    expect(store.sfxVolume).toBe(0)
  })

  it('guarda as configurações e ignora dados quebrados', async () => {
    const store = useAudioStore()
    store.setMusicVolume(0.25)
    store.toggleMute()
    await nextTick()
    setActivePinia(createPinia())
    const reloaded = useAudioStore()
    expect(reloaded.musicVolume).toBe(0.25)
    expect(reloaded.muted).toBe(true)
    localStorage.setItem('ondara:audio', '{"music":"alto","muted":"sim"}')
    setActivePinia(createPinia())
    const broken = useAudioStore()
    expect(broken.musicVolume).toBeGreaterThan(0)
    expect(broken.muted).toBe(false)
  })
})
