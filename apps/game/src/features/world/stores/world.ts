import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { getMap, maps, START_MAP } from '../maps'

const STORAGE_KEY = 'ondara:world'

interface Saved {
  readonly mapId: string
  readonly x: number
  readonly y: number
}

function load(): Saved | undefined {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (typeof raw !== 'object' || raw === null) return undefined
    const { mapId, x, y } = raw as Record<string, unknown>
    if (typeof mapId !== 'string' || typeof x !== 'number' || typeof y !== 'number') {
      return undefined
    }
    return maps.has(mapId) ? { mapId, x, y } : undefined
  } catch {
    return undefined
  }
}

function write(saved: Saved | undefined): void {
  try {
    if (saved) localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Sem armazenamento: o jogo só vale nesta sessão.
  }
}

export const useWorldStore = defineStore('world', () => {
  const saved = load()
  const mapId = ref(saved?.mapId ?? START_MAP)
  const spawnName = ref('default')
  /** Posição guardada, usada uma única vez ao retomar o jogo. */
  const resumeAt = ref(saved ? { x: saved.x, y: saved.y } : undefined)
  const hasSave = ref(saved !== undefined)
  /** Onde o herói está agora (atualizado pelo mapa em cena; serve ao minimapa). */
  const hero = ref<{ x: number; y: number }>({ x: 0, y: 0 })

  const map = computed(() => getMap(mapId.value))
  /** Onde o herói aparece neste mapa. */
  const spawn = computed(
    () => resumeAt.value ?? map.value.spawns.get(spawnName.value) ?? map.value.spawn,
  )

  function setHero(position: { readonly x: number; readonly y: number }): void {
    hero.value = { x: position.x, y: position.y }
  }

  function goTo(targetMapId: string, targetSpawn: string): void {
    mapId.value = targetMapId
    spawnName.value = targetSpawn
    resumeAt.value = undefined
    const { x, y } = spawn.value
    write({ mapId: targetMapId, x, y })
    hasSave.value = true
  }

  /** Guarda a posição do herói no mapa atual. */
  function savePosition(position: { readonly x: number; readonly y: number }): void {
    write({ mapId: mapId.value, x: position.x, y: position.y })
    hasSave.value = true
  }

  /** Volta ao começo e apaga o jogo salvo. */
  function newGame(): void {
    mapId.value = START_MAP
    spawnName.value = 'default'
    resumeAt.value = undefined
    write(undefined)
    hasSave.value = false
  }

  return { mapId, map, spawn, hasSave, hero, setHero, goTo, savePosition, newGame }
})
