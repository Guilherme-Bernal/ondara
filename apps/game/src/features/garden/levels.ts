export type GardenKind = 'collapse' | 'twins' | 'batch' | 'stall'

export interface GardenLevel {
  readonly id: string
  readonly kind: GardenKind
  readonly title: string
  /** Páginas da explicação mostrada antes de jogar a etapa. */
  readonly intro: readonly string[]
  readonly goal: string
  /** Quantas ganhas ao concluir a etapa pela primeira vez. */
  readonly reward: number
  /** Carta histórica entregue ao concluir. */
  readonly card?: string
}

/** Etapa 1: tomates do canteiro A a colher e quantos tomates há na horta. */
export const TOMATOES_TO_HARVEST = 3
export const SPOTS = 6
/** Etapa 2: pares por fileira, e quantos o jogador precisa olhar (e a cada erro, mais dois). */
export const PAIRS_PER_ROW = 8
export const PAIRS_TO_LOOK = 5
export const PAIRS_RETRY = 2
/** Etapas 3 e 4: tomates no ponto por vidro, quantos dá para colher por vez e o tempo de cada um. */
export const NEED = 3
export const MIN_PICK = 3
export const MAX_PICK = 6
export const PICK_SECONDS = 1
/** Etapa 3: vidros e tempo. */
export const JARS_TO_FILL = 5
export const TIME_LIMIT = 38
/** Etapa 4: clientes por rodada, paciência de cada um e pagamento. */
export const CUSTOMERS = 5
export const PATIENCE = 30
export const FAST_LEFT = 24
export const PRICE = 1
export const FAST_BONUS = 1

export const LEVELS: readonly GardenLevel[] = [
  {
    id: 'colheita',
    kind: 'collapse',
    title: 'Passo 1: olhar fixa o tomate',
    reward: 3,
    intro: [
      'A receita da Dona Fase: molho de tomate, com 6 tomates no ponto, 1 cebola, 2 dentes de alho, sal e manjericão. O difícil é achar os tomates, porque na horta dela eles não ficam parados.',
      'Cada tomate nasce nos dois canteiros ao mesmo tempo, o A (do sol) e o B (da sombra). Isso é uma superposição: antes de olhar, não existe um lugar certo, só uma chance para cada um. Por isso os tomates piscam entre os dois.',
      'Olhar é medir. Ao olhar, o tomate "decide" e aparece num canteiro só (50% para cada). E olhar de novo não muda mais: ele continua onde apareceu. Medir fixa o resultado.',
      'Mova o cursor com as setas. Enter olha o tomate. A tecla C colhe, mas só vale para tomate que já foi visto no canteiro A. Antes do terceiro, olhe de novo um tomate que já foi visto, para conferir que ele não muda.',
    ],
    goal: 'Colha 3 tomates do canteiro A e confira que olhar de novo não muda o lugar.',
  },
  {
    id: 'gemeos',
    kind: 'twins',
    title: 'Passo 2: tomates gêmeos',
    reward: 5,
    card: 'emaranhamento',
    intro: [
      'Na horta há duas fileiras de pares de tomates. Uma é de tomates comuns: cada tomate do par decide o seu canteiro sozinho. A outra é de tomates gêmeos, que nascem emaranhados.',
      'Emaranhamento: os dois tomates formam um único sistema. Cada um, sozinho, ainda é 50% A e 50% B, mas os resultados andam juntos: se um aparece no canteiro A, o outro aparece no A também. Einstein chamou isso de "ação fantasmagórica à distância".',
      'Você não sabe qual fileira é a gêmea. Olhe vários pares de cada fileira (Enter) e compare: na gêmea os dois tomates sempre combinam (=). Na comum combinam só cerca de metade das vezes.',
      'Quando tiver olhado pares suficientes das duas fileiras, aponte qual é a gêmea.',
    ],
    goal: 'Olhe pares das duas fileiras e descubra qual é a gêmea.',
  },
  {
    id: 'ponto',
    kind: 'batch',
    title: 'Passo 3: no ponto',
    reward: 8,
    intro: [
      'Nem todo tomate está no ponto: cada um tem 75% de chance de estar maduro, e só sabemos depois de colher. Cada vidro de molho precisa de 3 tomates no ponto.',
      'Você escolhe quantos tomates colher por vez (3 a 6) com ↑ e ↓. Se vierem menos de 3 no ponto, o molho desanda e a leva se perde. Se vierem mais, os extras estragam. Cada tomate demora um pouco para colher, e o relógio está correndo.',
      'Qual é o melhor número? Colher 3 só dá certo quando todos estão no ponto (42% das vezes), e as levas perdidas gastam tempo. Colher 6 quase nunca falha, mas cada tomate a mais custa 1 segundo. A tabela no painel mostra a chance de cada escolha, que é a distribuição binomial. Tem uma escolha melhor que as outras: descubra qual.',
    ],
    goal: 'Encha 5 vidros de molho antes que os 38 segundos acabem.',
  },
  {
    id: 'barraca',
    kind: 'stall',
    title: 'Passo 4: a barraca de molho',
    reward: 4,
    intro: [
      'Na feira, a Dona Fase vende molho. Chegam 5 clientes, um de cada vez, e cada um espera 30 segundos por um vidro.',
      'Servir paga 1 quanta, e mais 1 se o cliente for atendido em até 6 segundos. Quem cansa de esperar vai embora, e o próximo chega.',
      'Use o que aprendeu: colher tomates demais perde tempo, tomates de menos estraga a leva. Dá para repetir quando quiser.',
    ],
    goal: 'Atenda os 5 clientes da feira.',
  },
]

/** Carta entregue quando todas as etapas estão concluídas. */
export const FINAL_CARD = 'molho-da-dona-fase'
/** Índice da etapa repetível. */
export const REPEAT_INDEX = LEVELS.length - 1
