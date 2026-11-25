import { defineStore } from 'pinia'
import { ref } from 'vue'

const STORAGE_KEY = 'ondara:wallet'

function load(): number {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '0')
    return typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 ? raw : 0
  } catch {
    return 0
  }
}

function save(value: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    // Sem armazenamento: o saldo só vale nesta sessão.
  }
}

/** A moeda do Vale: a quanta. Só existe em unidades inteiras, como os quanta de energia. */
export const useWalletStore = defineStore('wallet', () => {
  const quantas = ref(load())
  /** Último ganho, para o aviso na tela. */
  const lastGain = ref(0)
  const gainTick = ref(0)

  function earn(amount: number): void {
    if (!Number.isInteger(amount) || amount <= 0) return
    quantas.value += amount
    lastGain.value = amount
    gainTick.value++
    save(quantas.value)
  }

  /** Gasta `amount` se houver saldo. Devolve se conseguiu. */
  function spend(amount: number): boolean {
    if (!Number.isInteger(amount) || amount <= 0 || amount > quantas.value) return false
    quantas.value -= amount
    save(quantas.value)
    return true
  }

  function clear(): void {
    quantas.value = 0
    lastGain.value = 0
    save(0)
  }

  return { quantas, lastGain, gainTick, earn, spend, clear }
})
