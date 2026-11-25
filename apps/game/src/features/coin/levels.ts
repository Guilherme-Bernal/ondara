export type CoinKind = 'guess' | 'law' | 'qubit' | 'bet'

export interface CoinLevel {
  readonly id: string
  readonly kind: CoinKind
  readonly title: string
  readonly lesson: readonly string[]
  readonly goal: string
  /** Quantas ganhas ao concluir a etapa pela primeira vez. */
  readonly reward: number
}

/** Intervalos de "% de caras" oferecidos na etapa dos grandes números. */
export const RANGES = [
  { label: '20% a 40% de caras', min: 20, max: 40 },
  { label: '40% a 60% de caras', min: 40, max: 60 },
  { label: '60% a 80% de caras', min: 60, max: 80 },
] as const

/** Chances de cara a alcançar na moeda quântica, em ordem (e o ângulo que as resolve). */
export const QUBIT_TARGETS = [
  { chance: 50, degrees: 90 },
  { chance: 75, degrees: 60 },
  { chance: 0, degrees: 180 },
] as const

export const GUESS_FLIPS = 10
export const BET_ROUNDS = 10
export const START_CHIPS = 10
/** Os lançamentos da etapa dos grandes números. */
export const BIG_FLIPS = 100
export const SMALL_FLIPS = 10

export const LEVELS: readonly CoinLevel[] = [
  {
    id: 'cara-ou-coroa',
    kind: 'guess',
    title: 'Cara ou coroa',
    reward: 3,
    lesson: [
      'O Bit achou uma moeda. Antes de ela cair, não dá para saber o lado: são duas possibilidades, e cada resposta vale 1 bit.',
      'Escolha um lado e deixe a moeda cair. Dez vezes. Veja quantas você acerta.',
    ],
    goal: 'Faça 10 lançamentos.',
  },
  {
    id: 'grandes-numeros',
    kind: 'law',
    title: 'Muitos lançamentos',
    reward: 5,
    lesson: [
      'Com poucos lançamentos, o resultado dá saltos. Com muitos, a conta se aproxima das chances de verdade: é a lei dos grandes números.',
      'Aposte em quantas caras saem em 100 lançamentos e depois confira. Teste também 10 lançamentos para ver a diferença.',
    ],
    goal: 'Escolha o intervalo certo e lance 100 moedas.',
  },
  {
    id: 'moeda-quantica',
    kind: 'qubit',
    title: 'A moeda do Ket',
    reward: 8,
    lesson: [
      'A moeda do Ket é um qubit. Em 0° ele é cara na certa. Inclinar o ângulo muda as chances, e a chance de cara é o quadrado de cos(ângulo/2).',
      'Medir é lançar: antes de medir, o qubit é uma mistura das duas faces, e a medição escolhe uma.',
    ],
    goal: 'Ajuste o ângulo para a chance pedida e fixe a moeda.',
  },
  {
    id: 'aposta-justa',
    kind: 'bet',
    title: 'Aposta justa',
    reward: 4,
    lesson: [
      'O Bit propõe um jogo com fichas de doce: cada rodada você aposta 1 ficha em cara ou coroa, e a moeda é justa.',
      'Ganha 1 se acertar, perde 1 se errar. A conta esperada de cada rodada é zero, então jogar não rende nada no longo prazo.',
    ],
    goal: 'Jogue 10 rodadas e veja como as fichas oscilam.',
  },
]

/** Carta entregue quando todas as etapas estão concluídas. */
export const FINAL_CARD = 'moeda-do-bit'
