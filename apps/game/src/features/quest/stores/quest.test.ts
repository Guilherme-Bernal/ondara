import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'

import { useJournalStore } from '../../journal/stores/journal'
import { useQuestStore } from './quest'

describe('useQuestStore', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('o objetivo acompanha o progresso', () => {
    const quest = useQuestStore()
    const journal = useJournalStore()
    expect(quest.objective).toContain('tutores')
    journal.collect('schrodinger')
    expect(quest.objective).toContain('tutores')
    journal.collect('shannon')
    expect(quest.objective).toContain('caixa do Ket')
    journal.collect('ket')
    expect(quest.objective).toContain('desafio')
    journal.collect('abaco-de-bits')
    expect(quest.objective).toContain('Explore os quartos')
    for (const id of [
      'equacao-de-schrodinger',
      'o-que-e-a-vida',
      'shannon-malabarista',
      'maquina-inutil',
      'cartas-com-einstein',
      'caderno-de-cabeceira',
      'bit-de-tukey',
      'caixa-de-pecas',
    ]) {
      journal.collect(id)
    }
    expect(quest.objective).toContain('moradores')
    for (const id of ['seu-mare', 'dona-fase', 'bit']) journal.collect(id)
    expect(quest.objective).toContain('estrada ao sul')
  })

  it('o portão só abre com os tutores vistos e o Ket acordado', () => {
    const quest = useQuestStore()
    const journal = useJournalStore()
    expect(quest.isMet('ready')).toBe(false)
    journal.collect('schrodinger')
    journal.collect('shannon')
    expect(quest.isMet('ready')).toBe(false)
    journal.collect('ket')
    expect(quest.isMet('ready')).toBe(true)
  })

  it('concluir abre a tela de fim e fica guardado', () => {
    const quest = useQuestStore()
    quest.conclude()
    expect(quest.ending).toBe(true)
    quest.dismiss()
    expect(quest.ending).toBe(false)
    expect(quest.finished).toBe(true)
    setActivePinia(createPinia())
    expect(useQuestStore().finished).toBe(true)
  })

  it('um jogo novo apaga o fim do capítulo', () => {
    const quest = useQuestStore()
    quest.conclude()
    quest.clear()
    expect(quest.finished).toBe(false)
    setActivePinia(createPinia())
    expect(useQuestStore().finished).toBe(false)
  })
})
