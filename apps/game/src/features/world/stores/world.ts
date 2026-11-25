import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { getMap, START_MAP } from '../maps'

export const useWorldStore = defineStore('world', () => {
  const mapId = ref(START_MAP)
  const spawnName = ref('default')

  const map = computed(() => getMap(mapId.value))
  /** Onde o herói aparece neste mapa. */
  const spawn = computed(() => map.value.spawns.get(spawnName.value) ?? map.value.spawn)

  function goTo(targetMapId: string, targetSpawn: string): void {
    mapId.value = targetMapId
    spawnName.value = targetSpawn
  }

  function reset(): void {
    goTo(START_MAP, 'default')
  }

  return { mapId, map, spawn, goTo, reset }
})
