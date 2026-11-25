import { vi } from 'vitest'

/** Coloca um localStorage em memória no ambiente de teste (que roda no Node). */
export function stubLocalStorage(): void {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string): string | null => data.get(key) ?? null,
    setItem: (key: string, value: string): void => {
      data.set(key, value)
    },
    removeItem: (key: string): void => {
      data.delete(key)
    },
    clear: (): void => {
      data.clear()
    },
  })
}
