import type { Dialog } from '@ondara/content'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'

import { dialogs } from '../dialogs'

export const useDialogStore = defineStore('dialog', () => {
  const active = shallowRef<Dialog | undefined>()
  const index = ref(0)
  /** NPC ao alcance do herói (para mostrar o aviso "E · Falar"). */
  const nearby = ref<string | undefined>()

  const isOpen = computed(() => active.value !== undefined)
  const speaker = computed(() => active.value?.speaker)
  const line = computed(() => active.value?.lines.at(index.value))

  function open(dialogId: string): void {
    const dialog = dialogs.get(dialogId)
    if (!dialog) throw new Error(`Diálogo desconhecido: ${dialogId}`)
    active.value = dialog
    index.value = 0
  }

  function close(): void {
    active.value = undefined
    index.value = 0
  }

  /** Avança para a próxima fala e fecha o diálogo depois da última. */
  function next(): void {
    if (!active.value) return
    if (index.value + 1 >= active.value.lines.length) close()
    else index.value++
  }

  function reset(): void {
    close()
    nearby.value = undefined
  }

  return { nearby, isOpen, speaker, line, open, next, close, reset }
})
