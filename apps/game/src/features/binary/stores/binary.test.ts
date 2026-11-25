import { createRng } from '@ondara/quantum'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { LEVELS } from '../levels'
import { MAX_BLUR, useBinaryStore } from './binary'

type Binary = ReturnType<typeof useBinaryStore>

/** Liga os bits certos para formar `value` (do mais pesado ao menos pesado). */
function form(binary: Binary, value: number): void {
  const count = binary.bits.length
  for (let i = 0; i < count; i++) {
    const weight = 2 ** (count - 1 - i)
    const wanted = (value & weight) === 0 ? 0 : 1
    if (binary.bits[i] !== wanted) binary.toggle(i)
  }
}

/** Vence a etapa atual de interruptores seguindo os alvos. */
function solveSwitches(binary: Binary): void {
  const targets = binary.level?.targets ?? []
  for (const target of targets) form(binary, target)
}

/** Vence o jogo de perguntas cortando sempre no meio. */
function solveSearch(binary: Binary): void {
  while (!binary.levelDone && binary.search) {
    const { lo, hi } = binary.search
    binary.askBelow(lo + Math.ceil((hi - lo + 1) / 2))
  }
}

describe('useBinaryStore', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('começa fechado, com o mapa bem embaçado', () => {
    const binary = useBinaryStore()
    expect(binary.isOpen).toBe(false)
    expect(binary.blur).toBe(MAX_BLUR)
    expect(binary.done).toBe(false)
  })

  it('abrir começa na primeira etapa, com os interruptores desligados', () => {
    const binary = useBinaryStore()
    binary.open()
    expect(binary.isOpen).toBe(true)
    expect(binary.level?.id).toBe('interruptor')
    expect(binary.bits).toEqual([0])
    expect(binary.target).toBe(1)
  })

  it('o interruptor pede ligar e depois desligar', () => {
    const binary = useBinaryStore()
    binary.open()
    binary.toggle(0)
    expect(binary.target).toBe(0)
    expect(binary.levelDone).toBe(false)
    binary.toggle(0)
    expect(binary.levelDone).toBe(true)
    expect(binary.completed).toEqual(['interruptor'])
  })

  it('formar o número certo avança para o próximo alvo', () => {
    const binary = useBinaryStore()
    binary.open()
    solveSwitches(binary)
    binary.next()
    expect(binary.level?.id).toBe('binario')
    form(binary, 5)
    expect(binary.target).toBe(9)
    expect(binary.tone).toBe('good')
    form(binary, 9)
    form(binary, 14)
    expect(binary.levelDone).toBe(true)
  })

  it('o jogo de perguntas aceita 4 perguntas e refaz se passar disso', () => {
    const binary = useBinaryStore()
    binary.setRandom(() => 0.99)
    binary.open()
    solveSwitches(binary)
    binary.next()
    solveSwitches(binary)
    binary.next()
    expect(binary.level?.kind).toBe('search')
    expect(binary.search?.secret).toBe(15)
    // Perguntando de um em um, o número sai só na pergunta 15: passa de 4 e recomeça.
    for (let k = 1; k <= 15; k++) binary.askBelow(k)
    expect(binary.levelDone).toBe(false)
    expect(binary.tone).toBe('bad')
    expect(binary.search?.questions).toBe(0)
    // Cortando sempre no meio, vence.
    binary.setRandom(createRng(1))
    binary.open()
    expect(binary.level?.kind).toBe('search')
    solveSearch(binary)
    expect(binary.levelDone).toBe(true)
    expect(binary.tone).toBe('good')
  })

  it('o byte pede K, E e T, e terminar tudo deixa o mapa nítido', () => {
    const binary = useBinaryStore()
    binary.open()
    solveSwitches(binary)
    binary.next()
    solveSwitches(binary)
    binary.next()
    solveSearch(binary)
    binary.next()
    expect(binary.level?.id).toBe('byte')
    expect(binary.bits).toHaveLength(8)
    solveSwitches(binary)
    expect(binary.levelDone).toBe(true)
    expect(binary.done).toBe(true)
    expect(binary.blur).toBe(0)
    binary.next()
    expect(binary.levelDone).toBe(false)
  })

  it('não deixa mexer nos interruptores com a etapa vencida', () => {
    const binary = useBinaryStore()
    binary.open()
    solveSwitches(binary)
    const frozen = [...binary.bits]
    binary.toggle(0)
    expect(binary.bits).toEqual(frozen)
  })

  it('guarda o progresso, só deixa voltar a etapas liberadas e um jogo novo apaga', () => {
    const binary = useBinaryStore()
    binary.open()
    solveSwitches(binary)
    setActivePinia(createPinia())
    const resumed = useBinaryStore()
    expect(resumed.completed).toEqual(['interruptor'])
    resumed.open()
    expect(resumed.level?.id).toBe('binario')
    resumed.select(3)
    expect(resumed.level?.id).toBe('binario')
    resumed.select(0)
    expect(resumed.level?.id).toBe('interruptor')
    resumed.clearProgress()
    setActivePinia(createPinia())
    expect(useBinaryStore().completed).toEqual([])
    expect(LEVELS.length).toBe(4)
  })
})
