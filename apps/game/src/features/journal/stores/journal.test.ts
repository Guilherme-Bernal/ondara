import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { useJournalStore } from './journal'

describe('useJournalStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('guarda uma carta nova uma única vez', () => {
    const journal = useJournalStore()
    expect(journal.collect('schrodinger')).toBe(true)
    expect(journal.collect('schrodinger')).toBe(false)
    expect(journal.has('schrodinger')).toBe(true)
    expect(journal.collected).toEqual(['schrodinger'])
    expect(journal.lastCollected).toBe('schrodinger')
  })

  it('recusa uma carta que não existe', () => {
    expect(() => useJournalStore().collect('fantasma')).toThrow(/desconhecida/)
  })

  it('abre e fecha o diário', () => {
    const journal = useJournalStore()
    journal.toggle()
    expect(journal.isOpen).toBe(true)
    journal.close()
    expect(journal.isOpen).toBe(false)
  })
})
