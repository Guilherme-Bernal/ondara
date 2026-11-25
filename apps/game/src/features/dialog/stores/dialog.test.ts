import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { useJournalStore } from '../../journal/stores/journal'
import { LEVELS } from '../../lab/levels'
import { LEVELS as LEVELS_COIN } from '../../coin/levels'
import { useCoinStore } from '../../coin/stores/coin'
import { LEVELS as LEVELS_FISHING } from '../../fishing/levels'
import { useFishingStore } from '../../fishing/stores/fishing'
import { LEVELS as LEVELS_GARDEN } from '../../garden/levels'
import { useGardenStore } from '../../garden/stores/garden'
import { useMarketStore } from '../../market/stores/market'
import { useBinaryStore } from '../../binary/stores/binary'
import { useLabStore } from '../../lab/stores/lab'
import { useQuestStore } from '../../quest/stores/quest'
import { useDialogStore } from './dialog'

/** Passa por todas as falas até o diálogo fechar. */
function finish(dialog: ReturnType<typeof useDialogStore>): void {
  while (dialog.isOpen) dialog.next()
}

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

  it('os tutores seguem a ordem: gato, minijogo de bits, explorar os quartos', () => {
    const dialog = useDialogStore()
    const journal = useJournalStore()
    const lab = useLabStore()
    const binary = useBinaryStore()
    dialog.open('schrodinger-intro')
    finish(dialog)
    dialog.open('schrodinger-intro')
    expect(dialog.line).toContain('quarto')
    finish(dialog)
    lab.completed = LEVELS.map((level) => level.id)
    journal.collect('ket')
    dialog.open('schrodinger-intro')
    expect(dialog.line).toContain('Ket te seguindo')
    finish(dialog)

    dialog.open('shannon-intro')
    expect(dialog.line).toContain('Shannon')
    finish(dialog)
    expect(binary.isOpen).toBe(false)
    dialog.open('shannon-intro')
    expect(dialog.line).toContain('desafio')
    finish(dialog)
    expect(binary.isOpen).toBe(true)
    binary.close()

    journal.collect('abaco-de-bits')
    dialog.open('shannon-intro')
    expect(dialog.line).toContain('Ábaco')
    finish(dialog)
    expect(binary.isOpen).toBe(false)
    dialog.open('schrodinger-intro')
    expect(dialog.line).toContain('Ábaco')
  })

  it('o prêmio do desafio entrega o Ábaco e fala do Cartógrafo', () => {
    const dialog = useDialogStore()
    const journal = useJournalStore()
    dialog.open('shannon-abaco')
    let text = ''
    while (dialog.isOpen) {
      text += dialog.line ?? ''
      dialog.next()
    }
    expect(text).toContain('Cartógrafo')
    expect(journal.has('abaco-de-bits')).toBe(true)
  })

  it('usa o rodapé por padrão', () => {
    const dialog = useDialogStore()
    dialog.open('schrodinger-intro')
    expect(dialog.style).toBe('footer')
  })

  it('o Bit abre a moeda, volta a abri-la e fecha o ciclo quando o jogo termina', () => {
    const dialog = useDialogStore()
    const journal = useJournalStore()
    const coin = useCoinStore()
    dialog.open('bit-intro')
    finish(dialog)
    expect(journal.has('bit')).toBe(true)
    expect(coin.isOpen).toBe(true)
    coin.close()
    dialog.open('bit-intro')
    expect(dialog.line).toContain('Voltou')
    finish(dialog)
    expect(coin.isOpen).toBe(true)
    coin.close()
    coin.completed = LEVELS_COIN.map((level) => level.id)
    dialog.open('bit-intro')
    expect(dialog.line).toContain('moeda justa')
  })

  it('o Seu Maré abre a pescaria, volta a abri-la e muda a fala quando tudo está feito', () => {
    const dialog = useDialogStore()
    const journal = useJournalStore()
    const fishing = useFishingStore()
    dialog.open('mare-intro')
    finish(dialog)
    expect(journal.has('seu-mare')).toBe(true)
    expect(fishing.isOpen).toBe(true)
    fishing.close()
    dialog.open('mare-intro')
    expect(dialog.line).toContain('Voltou')
    finish(dialog)
    expect(fishing.isOpen).toBe(true)
    fishing.close()
    fishing.completed = LEVELS_FISHING.map((level) => level.id)
    dialog.open('mare-intro')
    expect(dialog.line).toContain('pesca melhor')
  })

  it('a Dona Fase abre a horta, volta a abri-la e muda a fala quando o molho está pronto', () => {
    const dialog = useDialogStore()
    const journal = useJournalStore()
    const garden = useGardenStore()
    dialog.open('fase-intro')
    finish(dialog)
    expect(journal.has('dona-fase')).toBe(true)
    expect(garden.isOpen).toBe(true)
    garden.close()
    dialog.open('fase-intro')
    expect(dialog.line).toContain('Voltou')
    finish(dialog)
    expect(garden.isOpen).toBe(true)
    garden.close()
    garden.completed = LEVELS_GARDEN.map((level) => level.id)
    dialog.open('fase-intro')
    expect(dialog.line).toContain('melhor que o meu')
  })

  it('a dupla do mercadinho abre a loja, e cada um volta com a sua fala', () => {
    const dialog = useDialogStore()
    const journal = useJournalStore()
    const market = useMarketStore()
    dialog.open('erdos-intro')
    finish(dialog)
    expect(journal.has('erdos')).toBe(true)
    expect(market.isOpen).toBe(true)
    market.close()
    dialog.open('erdos-intro')
    expect(dialog.line).toContain('De volta')
    finish(dialog)
    expect(market.isOpen).toBe(true)
    market.close()
    dialog.open('backus-intro')
    finish(dialog)
    expect(journal.has('backus')).toBe(true)
    market.close()
    dialog.open('backus-intro')
    expect(dialog.line).toContain('Voltou')
  })
})
