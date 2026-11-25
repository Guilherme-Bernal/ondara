export type GardenKind = 'collapse' | 'twins' | 'enough' | 'stall'

export interface GardenLevel {
  readonly id: string
  readonly kind: GardenKind
  readonly title: string
  readonly lesson: readonly string[]
  readonly goal: string
  /** Quantas ganhas ao concluir a etapa pela primeira vez. */
  readonly reward: number
  /** Carta histórica entregue ao concluir. */
  readonly card?: string
}

export const TOMATOES_TO_HARVEST = 3
export const PAIRS_PER_ROW = 6
/** Tomates no ponto que cada vidro de molho precisa. */
export const NEED = 3
export const MIN_PICK = 3
export const MAX_PICK_FARM = 6
export const MAX_PICK_STALL = 8
export const JARS_TO_FILL = 3
export const STALL_ROUNDS = 5
/** Quanto a barraca paga por vidro de molho, e quanto custa cada tomate colhido (sementes e adubo). */
export const JAR_PRICE = 10
export const TOMATO_COST = 1

export const LEVELS: readonly GardenLevel[] = [
  {
    id: 'colheita',
    kind: 'collapse',
    title: 'Passo 1: colher',
    reward: 3,
    lesson: [
      'Receita da Dona Fase: molho de tomate, com 6 tomates, 1 cebola, 2 dentes de alho, sal e manjericão. O difícil é achar os tomates.',
      'Aqui cada tomate nasce em dois canteiros ao mesmo tempo, em superposição. Quando você olha, ele aparece em um só. Se olhar de novo, ele fica onde estava.',
    ],
    goal: 'Colha 3 tomates. Depois de olhar um, olhe de novo e veja que ele não muda.',
  },
  {
    id: 'gemeos',
    kind: 'twins',
    title: 'Passo 2: tomates gêmeos',
    reward: 5,
    card: 'emaranhamento',
    lesson: [
      'Na fileira gêmea os tomates nascem em pares emaranhados: se o primeiro aparece num canteiro, o outro está no mesmo, mesmo sem ninguém olhar.',
      'Na fileira comum, cada tomate é independente. Colha pares das duas e compare quantas vezes eles caem juntos.',
    ],
    goal: 'Colha 6 pares em cada fileira e compare.',
  },
  {
    id: 'ponto',
    kind: 'enough',
    title: 'Passo 3: no ponto',
    reward: 8,
    lesson: [
      'Nem todo tomate está no ponto: cada um tem 75% de chance. Cada vidro de molho pede 3 tomates no ponto.',
      'Colher poucos arrisca faltar. Colher muitos desperdiça. A conta das chances mostra quantos valem a pena.',
    ],
    goal: 'Encha 3 vidros colhendo no máximo 6 tomates por vez.',
  },
  {
    id: 'barraca',
    kind: 'stall',
    title: 'Passo 4: a barraca de molho',
    reward: 4,
    lesson: [
      'A Dona Fase vende molho na feira: cada vidro paga 10 quantas. Mas cada tomate colhido custa 1 quanta, no ponto ou não.',
      'É um negócio de risco. Colher demais come o lucro, colher de menos erra o vidro. Dá para repetir quando quiser.',
    ],
    goal: 'Faça 5 rodadas e descubra quantos tomates compensam.',
  },
]

/** Carta entregue quando todas as etapas estão concluídas. */
export const FINAL_CARD = 'molho-da-dona-fase'
/** Índice da etapa repetível. */
export const REPEAT_INDEX = LEVELS.length - 1
