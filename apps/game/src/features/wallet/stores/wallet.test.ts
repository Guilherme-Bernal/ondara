import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { useWalletStore } from './wallet'

describe('useWalletStore', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('começa vazia e soma ganhos inteiros', () => {
    const wallet = useWalletStore()
    expect(wallet.quantas).toBe(0)
    wallet.earn(5)
    wallet.earn(3)
    expect(wallet.quantas).toBe(8)
    expect(wallet.lastGain).toBe(3)
  })

  it('ignora valores quebrados ou negativos', () => {
    const wallet = useWalletStore()
    wallet.earn(1.5)
    wallet.earn(-2)
    wallet.earn(0)
    expect(wallet.quantas).toBe(0)
  })

  it('só gasta com saldo suficiente', () => {
    const wallet = useWalletStore()
    wallet.earn(4)
    expect(wallet.spend(5)).toBe(false)
    expect(wallet.quantas).toBe(4)
    expect(wallet.spend(3)).toBe(true)
    expect(wallet.quantas).toBe(1)
  })

  it('guarda o saldo e um jogo novo zera', () => {
    useWalletStore().earn(7)
    setActivePinia(createPinia())
    const resumed = useWalletStore()
    expect(resumed.quantas).toBe(7)
    resumed.clear()
    setActivePinia(createPinia())
    expect(useWalletStore().quantas).toBe(0)
  })
})
