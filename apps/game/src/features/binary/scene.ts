import type { CircuitNodeSpec, CircuitNodeState, CircuitWireSpec } from '@ondara/engine'

import { letterOf, placeValues, valueOf } from './bits'
import type { BitLevel } from './levels'
import { evaluate, GATE_LABEL, readoutText, type Choices, type Puzzle, type Row } from './logic'

export interface SceneLayout {
  readonly nodes: readonly CircuitNodeSpec[]
  readonly wires: readonly CircuitWireSpec[]
}

export type SceneStates = Record<string, CircuitNodeState>

/** Chave que muda quando o circuito precisa ser remontado do zero. */
export const layoutKey = (level: BitLevel | undefined, puzzleIndex: number): string =>
  `${level?.id ?? ''}:${String(level?.kind === 'logic' ? puzzleIndex : 0)}`

/** Bancada das etapas de contar: uma alavanca por bit, e um visor (ou uma lâmpada, no caso de 1 bit). */
export function driveLayout(level: BitLevel): SceneLayout {
  if (level.bits === 1) {
    return {
      nodes: [
        { id: 'bit0', kind: 'switch', x: 0, y: 1 },
        { id: 'lamp', kind: 'lamp', x: 4, y: 1 },
      ],
      wires: [{ from: 'bit0', to: 'lamp' }],
    }
  }
  const step = level.bits > 4 ? 1.35 : 2
  const nodes: CircuitNodeSpec[] = Array.from({ length: level.bits }, (_, i) => ({
    id: `bit${String(i)}`,
    kind: 'switch',
    x: i * step,
    y: 2,
  }))
  nodes.push({ id: 'show', kind: 'display', x: ((level.bits - 1) * step) / 2, y: 0 })
  return { nodes, wires: [] }
}

export function driveStates(level: BitLevel, bits: readonly number[]): SceneStates {
  const states: SceneStates = {}
  const weights = placeValues(level.bits)
  const value = valueOf(bits)
  bits.forEach((bit, i) => {
    const on = bit === 1
    states[`bit${String(i)}`] = {
      on,
      label: level.bits === 1 ? 'Interruptor' : String(weights.at(i) ?? ''),
    }
  })
  if (level.bits === 1) {
    states.lamp = { on: value === 1, label: 'Lâmpada' }
  } else {
    const letter = level.bits === 8 ? letterOf(value) : ''
    states.show = {
      on: value > 0,
      label: '',
      text: letter === '' ? String(value) : `${String(value)} = ${letter}`,
    }
  }
  return states
}

export function puzzleLayout(puzzle: Puzzle): SceneLayout {
  const nodes: CircuitNodeSpec[] = []
  const wires: CircuitWireSpec[] = []
  for (const part of puzzle.parts) {
    if (part.type === 'switch') nodes.push({ id: part.id, kind: 'switch', x: part.x, y: part.y })
    else if (part.type === 'slot') {
      nodes.push({ id: part.id, kind: 'gate', x: part.x, y: part.y })
      for (const input of part.inputs) wires.push({ from: input, to: part.id })
    } else if (part.type === 'lamp') {
      nodes.push({ id: part.id, kind: 'lamp', x: part.x, y: part.y })
      wires.push({ from: part.input, to: part.id })
    } else {
      nodes.push({ id: part.id, kind: 'display', x: part.x, y: part.y })
      for (const input of part.inputs) wires.push({ from: input, to: part.id })
    }
  }
  return { nodes, wires }
}

export interface PuzzleView {
  readonly choices: Choices
  readonly inputs: readonly boolean[]
  /** Encaixe selecionado (recebe o anel amarelo). */
  readonly selected?: string
  /** Linha da tabela em exame: marca as lâmpadas como certas ou erradas. */
  readonly row?: Row
}

export function puzzleStates(puzzle: Puzzle, view: PuzzleView): SceneStates {
  const inputs = view.row?.inputs ?? view.inputs
  const values = evaluate(puzzle, view.choices, inputs)
  const states: SceneStates = {}
  let lampIndex = 0
  for (const part of puzzle.parts) {
    const on = values[part.id]
    if (part.type === 'switch') {
      states[part.id] = { on, label: part.label }
    } else if (part.type === 'slot') {
      const kind = view.choices[part.id]
      states[part.id] = {
        on,
        label: kind === undefined ? '?' : GATE_LABEL[kind],
        empty: kind === undefined,
        mark: view.selected === part.id ? 'select' : undefined,
      }
    } else if (part.type === 'lamp') {
      const ok = view.row
        ? view.row.got.at(lampIndex) === view.row.expected.at(lampIndex)
        : undefined
      states[part.id] = {
        on,
        label: part.label,
        mark: ok === undefined ? undefined : ok ? 'ok' : 'bad',
      }
      lampIndex++
    } else {
      states[part.id] = { on, label: '', text: readoutText(part, values) }
    }
  }
  return states
}
