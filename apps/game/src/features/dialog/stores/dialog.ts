import type { Dialog } from '@ondara/content'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'

import { useCoinStore } from '../../coin/stores/coin'
import { useFishingStore } from '../../fishing/stores/fishing'
import { useGardenStore } from '../../garden/stores/garden'
import { useMarketStore } from '../../market/stores/market'
import { useBinaryStore } from '../../binary/stores/binary'
import { useJournalStore } from '../../journal/stores/journal'
import { useLabStore } from '../../lab/stores/lab'
import { useQuestStore } from '../../quest/stores/quest'
import { dialogs } from '../dialogs'

/** Quantas variantes encadeadas um diálogo pode ter. */
const MAX_VARIANT_HOPS = 4

export const useDialogStore = defineStore('dialog', () => {
  const active = shallowRef<Dialog | undefined>()
  const index = ref(0)
  /** NPC ao alcance do herói (para mostrar o aviso "E · Falar"). */
  const nearby = ref<string | undefined>()

  const isOpen = computed(() => active.value !== undefined)
  const speaker = computed(() => active.value?.speaker)
  const style = computed(() => active.value?.style ?? 'footer')
  const line = computed(() => active.value?.lines.at(index.value))

  function open(dialogId: string): void {
    const base = dialogs.get(dialogId)
    if (!base) throw new Error(`Diálogo desconhecido: ${dialogId}`)
    const quest = useQuestStore()
    let current = base
    // Uma variante pode ter outra variante (ex.: antes e depois de um desafio).
    for (let hop = 0; hop < MAX_VARIANT_HOPS; hop++) {
      const { variant } = current
      const next =
        variant !== undefined && quest.isMet(variant.when) ? dialogs.get(variant.use) : undefined
      if (!next) break
      current = next
    }
    active.value = current
    index.value = 0
  }

  function close(): void {
    active.value = undefined
    index.value = 0
  }

  /** Avança para a próxima fala. Depois da última, entrega a carta do diálogo (se houver) e fecha. */
  function next(): void {
    if (!active.value) return
    if (index.value + 1 < active.value.lines.length) {
      index.value++
      return
    }
    const { grantsCard, opens } = active.value
    if (grantsCard !== undefined) useJournalStore().collect(grantsCard)
    close()
    if (opens === 'lab') useLabStore().open()
    if (opens === 'binary') useBinaryStore().open()
    if (opens === 'coin') useCoinStore().open()
    if (opens === 'fishing') useFishingStore().open()
    if (opens === 'garden') useGardenStore().open()
    if (opens === 'market') useMarketStore().open()
    if (opens === 'chapter-end') useQuestStore().conclude()
  }

  function reset(): void {
    close()
    nearby.value = undefined
  }

  return { nearby, isOpen, speaker, style, line, open, next, close, reset }
})
