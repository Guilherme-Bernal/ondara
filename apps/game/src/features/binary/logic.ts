/** Portas que o jogador pode escolher. FIO só repassa o bit (uma porta que não faz nada). */
export type GateKind = 'WIRE' | 'NOT' | 'AND' | 'OR' | 'XOR'

/** Nome curto, o que aparece em cima do bloco na bancada. */
export const GATE_LABEL: Readonly<Record<GateKind, string>> = {
  WIRE: 'FIO',
  NOT: 'NÃO',
  AND: 'E',
  OR: 'OU',
  XOR: 'XOR',
}

/** A regra de cada porta em palavras, mostrada ao escolher. */
export const GATE_RULE: Readonly<Record<GateKind, string>> = {
  WIRE: 'FIO: só repassa o bit, sem mudar nada.',
  NOT: 'NÃO: inverte o bit. Entra 0, sai 1. Entra 1, sai 0.',
  AND: 'E: só dá 1 se TODAS as entradas forem 1.',
  OR: 'OU: dá 1 se PELO MENOS UMA entrada for 1.',
  XOR: 'XOR (ou exclusivo): dá 1 se as entradas forem DIFERENTES.',
}

export function evalGate(kind: GateKind, inputs: readonly boolean[]): boolean {
  const a = inputs.at(0) ?? false
  const b = inputs.at(1) ?? false
  switch (kind) {
    case 'WIRE':
      return a
    case 'NOT':
      return !a
    case 'AND':
      return a && b
    case 'OR':
      return a || b
    case 'XOR':
      return a !== b
  }
}

export interface SwitchPart {
  readonly type: 'switch'
  readonly id: string
  readonly label: string
  readonly x: number
  readonly y: number
}

/** Encaixe onde o jogador escolhe uma porta. */
export interface SlotPart {
  readonly type: 'slot'
  readonly id: string
  readonly label: string
  readonly x: number
  readonly y: number
  readonly inputs: readonly string[]
  readonly choices: readonly GateKind[]
}

export interface LampPart {
  readonly type: 'lamp'
  readonly id: string
  readonly label: string
  readonly x: number
  readonly y: number
  readonly input: string
}

/** Visor que junta vários bits num texto (por exemplo, "10" para vai-um e soma). */
export interface ReadoutPart {
  readonly type: 'readout'
  readonly id: string
  readonly label: string
  readonly x: number
  readonly y: number
  readonly inputs: readonly string[]
}

export type Part = SwitchPart | SlotPart | LampPart | ReadoutPart

/** Um circuito para montar: as peças vêm em ordem (as entradas sempre antes de quem as usa). */
export interface Puzzle {
  readonly id: string
  readonly title: string
  readonly story: string
  readonly parts: readonly Part[]
  /** O que cada lâmpada deve mostrar para as entradas dadas, na ordem das lâmpadas. */
  readonly expected: (inputs: readonly boolean[]) => readonly boolean[]
  /** Uma solução (por id de encaixe), para dicas e para os testes. */
  readonly solution: Readonly<Record<string, GateKind>>
}

export type Choices = Readonly<Partial<Record<string, GateKind>>>

export const switchesOf = (puzzle: Puzzle): SwitchPart[] =>
  puzzle.parts.filter((part): part is SwitchPart => part.type === 'switch')
export const slotsOf = (puzzle: Puzzle): SlotPart[] =>
  puzzle.parts.filter((part): part is SlotPart => part.type === 'slot')
export const lampsOf = (puzzle: Puzzle): LampPart[] =>
  puzzle.parts.filter((part): part is LampPart => part.type === 'lamp')

/**
 * Faz o sinal correr pelo circuito. Encaixe sem porta escolhida não conduz (sai 0).
 * `inputs` segue a ordem dos interruptores.
 */
export function evaluate(
  puzzle: Puzzle,
  choices: Choices,
  inputs: readonly boolean[],
): Readonly<Record<string, boolean>> {
  const values: Record<string, boolean> = {}
  let next = 0
  for (const part of puzzle.parts) {
    if (part.type === 'switch') {
      values[part.id] = inputs.at(next) ?? false
      next++
    } else if (part.type === 'slot') {
      const kind = choices[part.id]
      values[part.id] =
        kind === undefined
          ? false
          : evalGate(
              kind,
              part.inputs.map((id) => values[id] ?? false),
            )
    } else if (part.type === 'lamp') {
      values[part.id] = values[part.input] ?? false
    } else {
      values[part.id] = part.inputs.some((id) => values[id])
    }
  }
  return values
}

/** Bits dos visores e lâmpadas como texto, do primeiro ao último (ex.: vai-um e soma → "10"). */
export function readoutText(part: ReadoutPart, values: Readonly<Record<string, boolean>>): string {
  return part.inputs.map((id) => (values[id] ? '1' : '0')).join('')
}

export interface Row {
  readonly inputs: readonly boolean[]
  readonly expected: readonly boolean[]
  readonly got: readonly boolean[]
  readonly ok: boolean
}

/** Todas as combinações de `count` entradas, do 0…0 ao 1…1 (o primeiro interruptor é o mais pesado). */
export function combinations(count: number): boolean[][] {
  return Array.from({ length: 2 ** count }, (_, n) =>
    Array.from({ length: count }, (_, bit) => ((n >> (count - 1 - bit)) & 1) === 1),
  )
}

/** Roda todas as combinações de entradas e compara cada lâmpada com o esperado. */
export function check(puzzle: Puzzle, choices: Choices): Row[] {
  const lamps = lampsOf(puzzle)
  return combinations(switchesOf(puzzle).length).map((inputs) => {
    const values = evaluate(puzzle, choices, inputs)
    const got = lamps.map((lamp) => values[lamp.id])
    const expected = puzzle.expected(inputs)
    return { inputs, expected, got, ok: got.every((value, i) => value === expected.at(i)) }
  })
}

export const passes = (puzzle: Puzzle, choices: Choices): boolean =>
  check(puzzle, choices).every((row) => row.ok)

const sw = (id: string, label: string, x: number, y: number): SwitchPart => ({
  type: 'switch',
  id,
  label,
  x,
  y,
})
const lamp = (id: string, label: string, x: number, y: number, input: string): LampPart => ({
  type: 'lamp',
  id,
  label,
  x,
  y,
  input,
})
const slot = (
  id: string,
  label: string,
  x: number,
  y: number,
  inputs: readonly string[],
  choices: readonly GateKind[],
): SlotPart => ({ type: 'slot', id, label, x, y, inputs, choices })

const TWO: readonly GateKind[] = ['AND', 'OR', 'XOR']

/** Os desafios de porta: um circuito por vez, cada um com uma tabela da verdade a cumprir. */
export const GATE_PUZZLES: readonly Puzzle[] = [
  {
    id: 'nao',
    title: 'Inverter o bit',
    story:
      'A lâmpada deve acender quando o interruptor está DESLIGADO e apagar quando está LIGADO. Qual porta vira o bit do avesso?',
    parts: [
      sw('a', 'A', 0, 1),
      slot('g', 'porta', 3.5, 1, ['a'], ['WIRE', 'NOT']),
      lamp('l', 'Lâmpada', 7, 1, 'g'),
    ],
    expected: ([a]) => [!a],
    solution: { g: 'NOT' },
  },
  {
    id: 'e',
    title: 'Só se os dois',
    story:
      'A lâmpada só pode acender quando A e B estão ligados ao mesmo tempo. Teste as combinações com os interruptores antes de escolher.',
    parts: [
      sw('a', 'A', 0, 2),
      sw('b', 'B', 0, 0),
      slot('g', 'porta', 3.5, 1, ['a', 'b'], TWO),
      lamp('l', 'Lâmpada', 7, 1, 'g'),
    ],
    expected: ([a, b]) => [a && b],
    solution: { g: 'AND' },
  },
  {
    id: 'ou',
    title: 'Um ou outro',
    story:
      'Agora a lâmpada acende se A estiver ligado, ou se B estiver, ou se os dois estiverem. Só apaga quando os dois estão desligados.',
    parts: [
      sw('a', 'A', 0, 2),
      sw('b', 'B', 0, 0),
      slot('g', 'porta', 3.5, 1, ['a', 'b'], TWO),
      lamp('l', 'Lâmpada', 7, 1, 'g'),
    ],
    expected: ([a, b]) => [a || b],
    solution: { g: 'OR' },
  },
  {
    id: 'xor',
    title: 'Só se forem diferentes',
    story:
      'A lâmpada acende quando A e B são diferentes: um ligado e o outro desligado. Se os dois forem iguais (os dois 0 ou os dois 1), ela apaga.',
    parts: [
      sw('a', 'A', 0, 2),
      sw('b', 'B', 0, 0),
      slot('g', 'porta', 3.5, 1, ['a', 'b'], TWO),
      lamp('l', 'Lâmpada', 7, 1, 'g'),
    ],
    expected: ([a, b]) => [a !== b],
    solution: { g: 'XOR' },
  },
]

const sum = (inputs: readonly boolean[]): number => inputs.filter(Boolean).length

/** Os somadores: somar bits com portas. */
export const ADDER_PUZZLES: readonly Puzzle[] = [
  {
    id: 'meio-somador',
    title: 'Meio-somador',
    story:
      'Some A + B em binário. A lâmpada SOMA é o bit da direita do resultado e VAI-UM é o da esquerda. Lembre: 1 + 1 = 10, ou seja, soma 0 e vai-um 1. Que porta dá a soma? Qual dá o vai-um?',
    parts: [
      sw('a', 'A', 0, 2),
      sw('b', 'B', 0, 0),
      slot('s', 'porta 1', 3.5, 2.2, ['a', 'b'], TWO),
      slot('c', 'porta 2', 3.5, -0.2, ['a', 'b'], TWO),
      lamp('ls', 'SOMA', 7, 2.2, 's'),
      lamp('lc', 'VAI-UM', 7, -0.2, 'c'),
      { type: 'readout', id: 'r', label: 'resultado', x: 10, y: 1, inputs: ['c', 's'] },
    ],
    expected: (inputs) => [sum(inputs) % 2 === 1, sum(inputs) >= 2],
    solution: { s: 'XOR', c: 'AND' },
  },
  {
    id: 'somador-completo',
    title: 'Somador completo',
    story:
      'Agora somamos três bits: A, B e o vai-um que veio da casa ao lado (C). As portas 1 e 2 formam um meio-somador com A e B. As portas 3 e 4 somam esse resultado com C. A porta 5 junta os dois vai-uns. Escolha as cinco.',
    parts: [
      sw('a', 'A', 0, 3),
      sw('b', 'B', 0, 1.5),
      sw('c', 'C', 0, 0),
      slot('g1', 'porta 1', 3, 2.6, ['a', 'b'], TWO),
      slot('g2', 'porta 2', 3, 0.9, ['a', 'b'], TWO),
      slot('g3', 'porta 3', 6, 2.6, ['g1', 'c'], TWO),
      slot('g4', 'porta 4', 6, 0.9, ['g1', 'c'], TWO),
      slot('g5', 'porta 5', 9, 0.9, ['g2', 'g4'], TWO),
      lamp('ls', 'SOMA', 12, 2.6, 'g3'),
      lamp('lc', 'VAI-UM', 12, 0.9, 'g5'),
    ],
    expected: (inputs) => [sum(inputs) % 2 === 1, sum(inputs) >= 2],
    solution: { g1: 'XOR', g2: 'AND', g3: 'XOR', g4: 'AND', g5: 'OR' },
  },
]
