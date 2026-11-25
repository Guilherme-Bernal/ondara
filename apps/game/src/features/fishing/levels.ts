export type FishingKind = 'phase' | 'timing' | 'three'

export interface FishingLevel {
  readonly id: string
  readonly kind: FishingKind
  readonly title: string
  readonly lesson: readonly string[]
  readonly goal: string
  /** Quantas ganhas ao concluir a etapa pela primeira vez. */
  readonly reward: number
  /** Peixes a pegar (etapas de timing). */
  readonly catches: number
  /** Quantas por peixe pescado, sempre (a pescaria é repetível). */
  readonly perCatch: number
  /** Carta histórica entregue ao concluir. */
  readonly card?: string
}

/** Alvos da etapa das duas ondas: soma pedida (%) e o ângulo que a resolve. */
export const PHASE_TARGETS = [
  { amplitude: 0, degrees: 180, label: 'o mar calmo' },
  { amplitude: 100, degrees: 0, label: 'a maior onda' },
] as const

/** Alvos da etapa das três ondas, em % da soma máxima. */
export const THREE_TARGETS = [{ amplitude: 0 }, { amplitude: 100 }] as const

/** Margem (em pontos percentuais) aceita ao acertar a soma pedida. */
export const AMPLITUDE_MARGIN = 2
/** Fase inicial das ondas ajustáveis, em graus (fora dos alvos para obrigar a mexer). */
export const START_PHASE = 90
export const COOLDOWN = 1

export const LEVELS: readonly FishingLevel[] = [
  {
    id: 'ondas-somam',
    kind: 'phase',
    title: 'Duas ondas',
    reward: 3,
    catches: 0,
    perCatch: 0,
    card: 'experimento-de-young',
    lesson: [
      'O Seu Maré percebeu: o peixe só morde quando a onda da linha e a onda do peixe chegam juntas. Crista com crista, a onda cresce. Crista com vale, elas se cancelam.',
      'Esse acerto de tempo se chama fase. Mexa na fase da segunda onda e veja a soma mudar.',
    ],
    goal: 'Deixe o mar calmo (soma 0%) e depois faça a maior onda (soma 100%).',
  },
  {
    id: 'hora-certa',
    kind: 'timing',
    title: 'A hora certa',
    reward: 5,
    catches: 3,
    perCatch: 0,
    lesson: [
      'A onda do peixe vai e volta e, de tempos em tempos, fica em fase com a da linha. É a hora de puxar.',
      'Puxar fora de hora assusta o peixe, e ele demora um pouco para voltar.',
    ],
    goal: 'Puxe no pico da onda e pegue 3 peixes.',
  },
  {
    id: 'tres-ondas',
    kind: 'three',
    title: 'Três ondas',
    reward: 8,
    catches: 0,
    perCatch: 0,
    lesson: [
      'Dá para somar mais de duas ondas. Com três, as fases das duas últimas podem se anular com a primeira: três ondas defasadas igualmente se cancelam.',
      'É o mesmo princípio da interferência que o Ket usa no laboratório: cada caminho tem uma fase, e as fases decidem se a chance cresce ou some.',
    ],
    goal: 'Zere a soma e depois leve ao máximo, mexendo nas fases B e C.',
  },
  {
    id: 'pescaria',
    kind: 'timing',
    title: 'Pescaria do Seu Maré',
    reward: 4,
    catches: 5,
    perCatch: 1,
    lesson: [
      'Agora é serviço de verdade. O Seu Maré compra cada peixe por 1 quanta.',
      'Como a onda do peixe varia a cada rodada, é preciso olhar para acertar. Dá para repetir sempre que quiser.',
    ],
    goal: 'Pegue 5 peixes. Cada um vale 1 quanta.',
  },
]

/** Carta entregue quando todas as etapas estão concluídas. */
export const FINAL_CARD = 'pescaria-de-ondas'
/** Índice da etapa repetível. */
export const REPEAT_INDEX = LEVELS.length - 1
