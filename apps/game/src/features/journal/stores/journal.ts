import { defineStore } from 'pinia'
import { ref } from 'vue'

import { cards } from '../cards'

const STORAGE_KEY = 'ondara:journal'

function load(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter((id): id is string => typeof id === 'string' && cards.has(id))
  } catch {
    return []
  }
}

function save(ids: readonly string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Sem armazenamento disponível: o progresso só vale nesta sessão.
  }
}

export const useJournalStore = defineStore('journal', () => {
  const collected = ref<string[]>(load())
  const isOpen = ref(false)
  /** Última carta ganha, para o aviso na tela. */
  const lastCollected = ref<string | undefined>()

  function has(cardId: string): boolean {
    return collected.value.includes(cardId)
  }

  /** Guarda a carta no diário. Devolve true se era nova. */
  function collect(cardId: string): boolean {
    if (!cards.has(cardId)) throw new Error(`Carta desconhecida: ${cardId}`)
    if (has(cardId)) return false
    collected.value.push(cardId)
    save(collected.value)
    lastCollected.value = cardId
    return true
  }

  /** Apaga todas as cartas (usado ao começar um jogo novo). */
  function clear(): void {
    collected.value = []
    lastCollected.value = undefined
    save([])
  }

  function toggle(): void {
    isOpen.value = !isOpen.value
  }

  function close(): void {
    isOpen.value = false
  }

  return { collected, isOpen, lastCollected, has, collect, clear, toggle, close }
})
