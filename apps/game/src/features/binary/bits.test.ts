import { createRng } from '@ondara/quantum'
import { describe, expect, it } from 'vitest'

import { letterOf, placeValues, toggled, valueOf } from './bits'
import { decode, encode, NOISE_FLIPS, pickPositions, toBits, transmit } from './channel'
import { LEVELS, MESSAGE_BYTES } from './levels'
import {
  ADDER_PUZZLES,
  check,
  combinations,
  evalGate,
  evaluate,
  GATE_PUZZLES,
  lampsOf,
  passes,
  slotsOf,
  switchesOf,
  type GateKind,
} from './logic'

describe('bits', () => {
  it('lê o valor de uma fileira de bits', () => {
    expect(valueOf([1])).toBe(1)
    expect(valueOf([0, 1, 0, 1])).toBe(5)
    expect(valueOf([0, 1, 0, 0, 1, 0, 1, 1])).toBe(75)
  })

  it('os pesos das casas dobram da direita para a esquerda', () => {
    expect(placeValues(4)).toEqual([8, 4, 2, 1])
    expect(placeValues(8)).toEqual([128, 64, 32, 16, 8, 4, 2, 1])
  })

  it('troca um bit sem mudar a fileira original', () => {
    const bits = [0, 1, 0]
    expect(toggled(bits, 0)).toEqual([1, 1, 0])
    expect(toggled(bits, 1)).toEqual([0, 0, 0])
    expect(bits).toEqual([0, 1, 0])
  })

  it('K, E e T valem 75, 69 e 84', () => {
    expect(letterOf(75)).toBe('K')
    expect(letterOf(69)).toBe('E')
    expect(letterOf(84)).toBe('T')
    expect(letterOf(3)).toBe('')
  })
})

describe('portas lógicas', () => {
  it('cada porta segue a sua tabela da verdade', () => {
    const table = (kind: GateKind): boolean[] =>
      combinations(2).map((inputs) => evalGate(kind, inputs))
    expect(table('AND')).toEqual([false, false, false, true])
    expect(table('OR')).toEqual([false, true, true, true])
    expect(table('XOR')).toEqual([false, true, true, false])
    expect(evalGate('NOT', [false])).toBe(true)
    expect(evalGate('NOT', [true])).toBe(false)
    expect(evalGate('WIRE', [true])).toBe(true)
  })

  it('as combinações vão de 0…0 a 1…1', () => {
    expect(combinations(2)).toEqual([
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ])
    expect(combinations(3)).toHaveLength(8)
  })

  it('cada desafio tem solução, e circuito vazio não passa', () => {
    for (const puzzle of [...GATE_PUZZLES, ...ADDER_PUZZLES]) {
      expect(passes(puzzle, puzzle.solution), puzzle.id).toBe(true)
      expect(passes(puzzle, {}), puzzle.id).toBe(false)
    }
  })

  it('a solução só usa portas oferecidas no encaixe e cobre todos os encaixes', () => {
    for (const puzzle of [...GATE_PUZZLES, ...ADDER_PUZZLES]) {
      for (const slot of slotsOf(puzzle)) {
        const kind = puzzle.solution[slot.id]
        expect(kind, `${puzzle.id}/${slot.id}`).toBeDefined()
        expect(slot.choices).toContain(kind)
      }
    }
  })

  it('um chute errado reprova e o teste diz em quais combinações', () => {
    const e = GATE_PUZZLES.find((p) => p.id === 'e')
    if (!e) throw new Error('desafio ausente')
    const rows = check(e, { g: 'OR' })
    expect(rows.filter((row) => !row.ok)).toHaveLength(2)
    expect(rows.at(1)?.ok).toBe(false)
    expect(rows.at(0)?.ok).toBe(true)
  })

  it('só uma das portas de cada desafio de 2 entradas serve', () => {
    for (const puzzle of GATE_PUZZLES.filter((p) => switchesOf(p).length === 2)) {
      const works = ['AND', 'OR', 'XOR'].filter((kind) => passes(puzzle, { g: kind as GateKind }))
      expect(works, puzzle.id).toEqual([puzzle.solution.g])
    }
  })

  it('o meio-somador soma 1 + 1 = 10', () => {
    const half = ADDER_PUZZLES.find((p) => p.id === 'meio-somador')
    if (!half) throw new Error('desafio ausente')
    const values = evaluate(half, half.solution, [true, true])
    expect(values.ls).toBe(false)
    expect(values.lc).toBe(true)
    expect(values.r).toBe(true)
  })

  it('o somador completo soma qualquer trio de bits', () => {
    const full = ADDER_PUZZLES.find((p) => p.id === 'somador-completo')
    if (!full) throw new Error('desafio ausente')
    const [soma, vaiUm] = lampsOf(full)
    for (const inputs of combinations(3)) {
      const values = evaluate(full, full.solution, inputs)
      const total = inputs.filter(Boolean).length
      expect(values[soma.id], inputs.join()).toBe(total % 2 === 1)
      expect(values[vaiUm.id], inputs.join()).toBe(total >= 2)
    }
  })

  it('escolher portas ao acaso quase nunca passa no somador completo', () => {
    const full = ADDER_PUZZLES.find((p) => p.id === 'somador-completo')
    if (!full) throw new Error('desafio ausente')
    const slots = slotsOf(full)
    const kinds: GateKind[] = ['AND', 'OR', 'XOR']
    let working = 0
    let total = 0
    for (let n = 0; n < 3 ** slots.length; n++) {
      const choices = Object.fromEntries(
        slots.map((slot, i) => [slot.id, kinds[Math.floor(n / 3 ** i) % 3]]),
      )
      total++
      if (passes(full, choices)) working++
    }
    expect(working).toBeGreaterThan(0)
    expect(working / total).toBeLessThan(0.02)
  })
})

describe('canal com ruído', () => {
  it('converte um byte em bits e de volta', () => {
    expect(toBits(75)).toEqual([0, 1, 0, 0, 1, 0, 1, 1])
    expect(valueOf(toBits(84))).toBe(84)
  })

  it('repete cada bit e a votação desfaz um bit virado por grupo', () => {
    expect(encode([1, 0], 3)).toEqual([1, 1, 1, 0, 0, 0])
    expect(decode([1, 0, 1, 0, 0, 1], 3)).toEqual([1, 0])
    expect(decode([1, 1, 0], 3)).toEqual([1])
    expect(decode([1, 0, 0], 3)).toEqual([0])
  })

  it('o ruído vira bits diferentes entre si', () => {
    const random = createRng(3)
    for (let i = 0; i < 200; i++) {
      const positions = pickPositions(24, NOISE_FLIPS, random)
      expect(new Set(positions).size).toBe(NOISE_FLIPS)
    }
  })

  it('sem proteção a mensagem sempre chega errada', () => {
    const random = createRng(11)
    for (let i = 0; i < 100; i++) {
      expect(transmit(toBits(75), 1, random).ok).toBe(false)
    }
  })

  it('com 3 cópias quase sempre chega, e só falha quando o ruído acerta o mesmo grupo', () => {
    const random = createRng(5)
    let failures = 0
    const runs = 600
    for (let i = 0; i < runs; i++) {
      const result = transmit(toBits(75), 3, random)
      if (!result.ok) {
        failures++
        const groups = result.flipped
          .map((hit, index) => (hit ? Math.floor(index / 3) : -1))
          .filter((group) => group >= 0)
        expect(new Set(groups).size).toBe(1)
      }
    }
    expect(failures / runs).toBeGreaterThan(0.03)
    expect(failures / runs).toBeLessThan(0.15)
  })
})

describe('etapas', () => {
  it('têm ids únicos, explicação e conteúdo coerente com o tipo', () => {
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length)
    for (const level of LEVELS) {
      expect(level.lesson.length, level.id).toBeGreaterThanOrEqual(3)
      if (level.kind === 'drive') {
        expect(level.targets.length, level.id).toBeGreaterThan(0)
        for (const target of level.targets) expect(target, level.id).toBeLessThan(2 ** level.bits)
      }
      if (level.kind === 'logic') expect(level.puzzles.length, level.id).toBeGreaterThan(0)
    }
  })

  it('a mensagem do canal é K, E, T', () => {
    expect(MESSAGE_BYTES.map(letterOf).join('')).toBe('KET')
  })
})
