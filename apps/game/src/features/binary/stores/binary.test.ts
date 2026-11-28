import { createRng } from '@ondara/quantum'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { useJournalStore } from '../../journal/stores/journal'
import { LEVELS, MESSAGE_BYTES } from '../levels'
import { MAX_BLUR, useBinaryStore } from './binary'

type Binary = ReturnType<typeof useBinaryStore>

function skipIntro(binary: Binary): void {
  while (binary.introPage >= 0) binary.nextIntro()
}

/** Liga os bits certos para formar `value` (do mais pesado ao menos pesado). */
function form(binary: Binary, value: number): void {
  const count = binary.bits.length
  for (let i = 0; i < count; i++) {
    const weight = 2 ** (count - 1 - i)
    const wanted = (value & weight) === 0 ? 0 : 1
    if (binary.bits[i] !== wanted) binary.toggle(i)
  }
}

/** Joga a etapa atual como um jogador: lê a explicação, monta e confirma com Enter. */
function play(binary: Binary): void {
  const level = binary.level
  if (!level) throw new Error('sem etapa')
  skipIntro(binary)
  if (level.kind === 'drive') {
    for (const target of level.targets) form(binary, target)
  } else if (level.kind === 'logic') {
    for (let n = level.puzzles.length; n > 0; n--) {
      const puzzle = binary.puzzle
      if (!puzzle) throw new Error('sem desafio')
      for (const [slot, kind] of Object.entries(puzzle.solution)) binary.choose(slot, kind)
      binary.confirm()
      if (!binary.levelDone) binary.confirm()
    }
  } else {
    binary.setCopies(3)
    for (let guard = 0; guard < 200 && !binary.levelDone; guard++) binary.confirm()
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

  it('abrir começa na primeira etapa, com a explicação na frente', () => {
    const binary = useBinaryStore()
    binary.open()
    expect(binary.isOpen).toBe(true)
    expect(binary.level?.id).toBe('interruptor')
    expect(binary.introPage).toBe(0)
    binary.toggle(0)
    expect(binary.bits).toEqual([0])
    skipIntro(binary)
    binary.toggle(0)
    expect(binary.bits).toEqual([1])
  })

  it('o interruptor pede ligar e depois desligar', () => {
    const binary = useBinaryStore()
    binary.open()
    skipIntro(binary)
    binary.toggle(0)
    expect(binary.levelDone).toBe(false)
    expect(binary.tone).toBe('good')
    binary.toggle(0)
    expect(binary.levelDone).toBe(true)
    expect(binary.completed).toEqual(['interruptor'])
  })

  it('tocar em qualquer coisa não conclui as etapas de contar', () => {
    const binary = useBinaryStore()
    binary.completed = ['interruptor']
    binary.open()
    expect(binary.level?.id).toBe('binario')
    skipIntro(binary)
    binary.toggle(3)
    binary.toggle(2)
    expect(binary.value).toBe(3)
    expect(binary.levelDone).toBe(false)
    form(binary, 5)
    expect(binary.targetIndex).toBe(1)
    form(binary, 9)
    form(binary, 14)
    expect(binary.levelDone).toBe(true)
  })

  it('o clique na alavanca 3D vira o bit certo', () => {
    const binary = useBinaryStore()
    binary.completed = ['interruptor']
    binary.open()
    skipIntro(binary)
    binary.pick('bit3')
    expect(binary.bits).toEqual([0, 0, 0, 1])
  })

  it('as etapas se liberam em ordem e a barra de nitidez acompanha', () => {
    const binary = useBinaryStore()
    binary.open()
    binary.select(2)
    expect(binary.levelIndex).toBe(0)
    play(binary)
    expect(binary.blur).toBeCloseTo(MAX_BLUR * (1 - 1 / LEVELS.length), 9)
    binary.select(0)
    expect(binary.levelIndex).toBe(0)
  })

  it('o chute errado de porta reprova e diz onde errou, sem avançar', () => {
    const binary = useBinaryStore()
    binary.completed = ['interruptor', 'binario', 'byte']
    binary.open()
    expect(binary.level?.id).toBe('portas')
    skipIntro(binary)
    binary.confirm()
    expect(binary.report).toBeUndefined()
    expect(binary.message).toContain('encaixes vazios')
    binary.choose('g', 'WIRE')
    binary.confirm()
    expect(binary.report).toBeDefined()
    expect(binary.puzzleSolved).toBe(false)
    expect(binary.tone).toBe('bad')
    expect(binary.message).toContain('Falhou')
    expect(binary.message).toContain('Lâmpada deveria')
    expect(binary.puzzleIndex).toBe(0)
  })

  it('escolher uma porta que o encaixe não oferece é ignorado', () => {
    const binary = useBinaryStore()
    binary.completed = ['interruptor', 'binario', 'byte']
    binary.open()
    skipIntro(binary)
    binary.choose('g', 'AND')
    expect(binary.choices.g).toBeUndefined()
  })

  it('clicar na porta troca a escolha em ciclo', () => {
    const binary = useBinaryStore()
    binary.completed = ['interruptor', 'binario', 'byte']
    binary.open()
    skipIntro(binary)
    binary.pick('g')
    expect(binary.choices.g).toBe('WIRE')
    binary.pick('g')
    expect(binary.choices.g).toBe('NOT')
    binary.pick('g')
    expect(binary.choices.g).toBe('WIRE')
  })

  it('experimentar os interruptores mostra o sinal correndo no circuito', () => {
    const binary = useBinaryStore()
    binary.completed = ['interruptor', 'binario', 'byte']
    binary.open()
    skipIntro(binary)
    binary.choose('g', 'NOT')
    expect(binary.values.l).toBe(true)
    binary.toggle(0)
    expect(binary.values.a).toBe(true)
    expect(binary.values.l).toBe(false)
  })

  it('passar em todas as portas libera a carta e a etapa de somar', () => {
    const binary = useBinaryStore()
    const journal = useJournalStore()
    binary.completed = ['interruptor', 'binario', 'byte']
    binary.open()
    play(binary)
    expect(binary.completed).toContain('portas')
    expect(journal.has('portas-logicas')).toBe(true)
    binary.next()
    expect(binary.level?.id).toBe('somador')
    play(binary)
    expect(journal.has('somador-de-reles')).toBe(true)
  })

  it('o canal: sem proteção sempre falha, e a letra só avança quando chega certa', () => {
    const binary = useBinaryStore()
    binary.setRandom(createRng(9))
    binary.completed = ['interruptor', 'binario', 'byte', 'portas', 'somador']
    binary.open()
    expect(binary.level?.id).toBe('ruido')
    skipIntro(binary)
    expect(binary.letter).toBe('K')
    for (let i = 0; i < 5; i++) {
      binary.send()
      expect(binary.transmission?.ok).toBe(false)
      expect(binary.tone).toBe('bad')
      expect(binary.delivered).toBe(0)
      binary.next()
      expect(binary.transmission).toBeUndefined()
    }
    binary.setCopies(3)
    for (let guard = 0; guard < 30 && binary.delivered < 1; guard++) {
      binary.send()
      binary.next()
    }
    expect(binary.delivered).toBe(1)
    expect(binary.letter).toBe('E')
  })

  it('bots com 3 cópias entregam K, E, T em qualquer sorte e liberam a carta final', () => {
    for (let seed = 1; seed <= 40; seed++) {
      setActivePinia(createPinia())
      const binary = useBinaryStore()
      const journal = useJournalStore()
      binary.setRandom(createRng(seed))
      binary.completed = ['interruptor', 'binario', 'byte', 'portas', 'somador']
      binary.open()
      play(binary)
      expect(binary.levelDone, `semente ${String(seed)}`).toBe(true)
      expect(binary.delivered).toBe(MESSAGE_BYTES.length)
      expect(binary.done).toBe(true)
      expect(journal.has('teorema-do-canal')).toBe(true)
    }
  })

  it('o jogo todo se completa de ponta a ponta', () => {
    const binary = useBinaryStore()
    binary.setRandom(createRng(2))
    binary.open()
    for (const level of LEVELS) {
      expect(binary.level?.id).toBe(level.id)
      play(binary)
      expect(binary.levelDone).toBe(true)
      binary.next()
    }
    expect(binary.done).toBe(true)
    expect(binary.blur).toBe(0)
    expect(binary.levelDone).toBe(false)
  })

  it('reabrir com tudo feito volta à primeira etapa, e limpar o progresso zera', () => {
    const binary = useBinaryStore()
    binary.completed = LEVELS.map((l) => l.id)
    binary.open()
    expect(binary.levelIndex).toBe(0)
    binary.clearProgress()
    expect(binary.isOpen).toBe(false)
    expect(binary.completed).toEqual([])
    expect(binary.blur).toBe(MAX_BLUR)
  })
})
