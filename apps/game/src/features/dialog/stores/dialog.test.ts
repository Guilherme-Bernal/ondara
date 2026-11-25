import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { useJournalStore } from '../../journal/stores/journal'
import { LEVELS } from '../../lab/levels'
import { useLabStore } from '../../lab/stores/lab'
import { useQuestStore } from '../../quest/stores/quest'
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

  it('abre o laboratório ao terminar a conversa da caixa do Ket', () => {
    const dialog = useDialogStore()
    const lab = useLabStore()
    dialog.open('sch-caixa')
    dialog.close()
    expect(lab.isOpen).toBe(false)
    dialog.open('sch-caixa')
    while (dialog.isOpen) dialog.next()
    expect(lab.isOpen).toBe(true)
  })

  it('depois de concluir o minijogo, a caixa tem uma conversa nova', () => {
    const dialog = useDialogStore()
    const lab = useLabStore()
    dialog.open('sch-caixa')
    const before = dialog.line
    lab.completed = LEVELS.map((level) => level.id)
    dialog.close()
    dialog.open('sch-caixa')
    expect(dialog.line).not.toBe(before)
    while (dialog.isOpen) dialog.next()
    expect(lab.isOpen).toBe(true)
    expect(lab.levelIndex).toBe(0)
  })

  it('o portão da estrada sul só abre com os tutores vistos e o Ket acordado', () => {
    const dialog = useDialogStore()
    const journal = useJournalStore()
    const quest = useQuestStore()
    dialog.open('placa-estrada')
    expect(dialog.line).toContain('fechada')
    dialog.close()
    for (const id of ['schrodinger', 'shannon', 'ket']) journal.collect(id)
    dialog.open('placa-estrada')
    expect(dialog.line).toContain('destrancado')
    while (dialog.isOpen) dialog.next()
    expect(quest.ending).toBe(true)
    expect(quest.finished).toBe(true)
  })

  it('usa o rodapé por padrão', () => {
    const dialog = useDialogStore()
    dialog.open('schrodinger-intro')
    expect(dialog.style).toBe('footer')
  })
})
