import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { useJournalStore } from '../../journal/stores/journal'
import { useDialogStore } from './dialog'

describe('useDialogStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('começa fechado', () => {
    const dialog = useDialogStore()
    expect(dialog.isOpen).toBe(false)
    expect(dialog.line).toBeUndefined()
  })

  it('abre na primeira fala e avança até fechar', () => {
    const dialog = useDialogStore()
    dialog.open('schrodinger-intro')
    expect(dialog.isOpen).toBe(true)
    expect(dialog.speaker).toBe('Schrödinger')
    const first = dialog.line
    dialog.next()
    expect(dialog.line).not.toBe(first)
    dialog.next()
    dialog.next()
    expect(dialog.isOpen).toBe(false)
  })

  it('recusa um diálogo que não existe', () => {
    expect(() => {
      useDialogStore().open('nao-existe')
    }).toThrow(/desconhecido/)
  })

  it('reset fecha tudo e limpa o NPC próximo', () => {
    const dialog = useDialogStore()
    dialog.nearby = 'erwin'
    dialog.open('schrodinger-intro')
    dialog.reset()
    expect(dialog.isOpen).toBe(false)
    expect(dialog.nearby).toBeUndefined()
  })

  it('entrega a carta ao terminar o diálogo, mas não ao fechar no meio', () => {
    const dialog = useDialogStore()
    const journal = useJournalStore()
    dialog.open('schrodinger-intro')
    dialog.next()
    dialog.close()
    expect(journal.has('schrodinger')).toBe(false)
    dialog.open('schrodinger-intro')
    dialog.next()
    dialog.next()
    dialog.next()
    expect(journal.has('schrodinger')).toBe(true)
  })

  it('usa tela cheia para personagens importantes', () => {
    const dialog = useDialogStore()
    dialog.open('schrodinger-intro')
    expect(dialog.style).toBe('fullscreen')
  })
})
