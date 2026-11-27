export type CoinKind = 'fair' | 'biased' | 'qubit' | 'game'

export interface CoinLevel {
  readonly id: string
  readonly kind: CoinKind
  readonly title: string
  /** Fileiras de pinos do tabuleiro (os baldes são `rows + 1`). */
  readonly rows: number
  /** Páginas da explicação mostrada antes de jogar a etapa. */
  readonly intro: readonly string[]
  readonly goal: string
  /** Quantas ganhas ao concluir a etapa pela primeira vez. */
  readonly reward: number
}

/** Chance de esquerda dos pinos justos, em %. */
export const BASE_BIAS = 50
/** Bolinhas que o jogador precisa soltar para ver a pilha antes da aposta. */
export const WARMUP_BALLS = 10
/** Bolinhas da aposta na etapa 1. */
export const BET_BALLS = 40
/** Bolinhas que o jogador solta antes de adivinhar a chance (etapa 2), e a cada nova tentativa. */
export const STUDY_BALLS = 20
export const STUDY_RETRY = 10
/** As chances possíveis de ir para a esquerda na etapa 2. */
export const BIASES = [25, 50, 75] as const
/** Bolinhas soltas para conferir o ângulo na etapa do qubit. */
export const CHECK_BALLS = 20
/** Chances de cara pedidas na etapa do qubit, em ordem (margem em pontos percentuais). */
export const QUBIT_TARGETS = [50, 75, 0] as const
export const CHANCE_MARGIN = 3
/** Rodadas e bolinhas por rodada no jogo final; cada acerto vale `PER_HIT` quanta. */
export const GAME_ROUNDS = 4
export const GAME_BALLS = 4
export const PER_HIT = 1
/** Rapidez com que o ângulo gira ao segurar ← ou → (graus por segundo). */
export const TURN_RATE = 45

export const LEVELS: readonly CoinLevel[] = [
  {
    id: 'cara-ou-coroa',
    kind: 'fair',
    title: 'Cada pino é uma moeda',
    rows: 4,
    reward: 3,
    intro: [
      'Este é o tabuleiro do Bit, um plinko. A bolinha cai e, em cada pino, vai para a esquerda ou para a direita, como numa moeda: cara é esquerda e coroa é direita. Cada pino sorteia 1 bit, uma escolha entre duas possibilidades.',
      'Com 4 fileiras de pinos, a bolinha faz 4 sorteios e cai num dos 5 baldes. O número do balde diz quantas vezes ela foi para a direita: 0, 1, 2, 3 ou 4.',
      'Repare nos caminhos: só existe 1 jeito de chegar ao balde 0 (esquerda, esquerda, esquerda, esquerda), mas existem 6 jeitos de chegar ao balde do meio (duas vezes para cada lado, em qualquer ordem). Mais caminhos significam mais chance, então o balde do meio enche mais.',
      'Solte 10 bolinhas e veja a pilha crescer. Depois o Bit vai propor uma aposta: qual balde recebe mais bolinhas em 40 lançamentos?',
    ],
    goal: 'Solte 10 bolinhas, depois aposte no balde que mais vai encher.',
  },
  {
    id: 'moeda-viciada',
    kind: 'biased',
    title: 'A moeda viciada',
    rows: 4,
    reward: 5,
    intro: [
      'O Bit trocou os pinos sem avisar, e agora eles podem não ser justos. Em cada pino, a chance de a bolinha ir para a esquerda pode ser 25%, 50% ou 75%.',
      'Você não vê a chance, só vê onde as bolinhas caem. Se a pilha se inclina para a esquerda, os pinos favorecem a esquerda. Descobrir uma chance a partir de dados é o trabalho da estatística, e é assim que os físicos medem um qubit: repetindo muitas vezes.',
      'Com poucas bolinhas a pilha engana, porque a sorte pesa. Com muitas, a proporção se aproxima da chance verdadeira: é a lei dos grandes números. Solte ao menos 20 bolinhas, olhe a porcentagem de passos para a esquerda no painel e então responda.',
    ],
    goal: 'Solte bolinhas, descubra a chance de ir para a esquerda e responda.',
  },
  {
    id: 'moeda-quantica',
    kind: 'qubit',
    title: 'A moeda do Ket',
    rows: 4,
    reward: 8,
    intro: [
      'O Ket usa um qubit no lugar da moeda. Um qubit tem dois estados, |0⟩ (cara, esquerda) e |1⟩ (coroa, direita), e pode estar numa mistura dos dois, que se chama superposição.',
      'Para controlar a mistura, giramos o qubit por um ângulo θ, como uma seta num círculo. Com θ = 0° é cara na certa, com θ = 180° é coroa na certa, e com 90° é meio a meio.',
      'A chance de cara é cos²(θ/2). Medir o qubit é como lançar a moeda: ele escolhe cara ou coroa com essa chance (a regra de Born). Cada pino do tabuleiro agora mede um qubit com o ângulo que você escolheu. Exemplo: θ = 60° dá cos²(30°) = 75% de cara.',
      'O Bit vai pedir três chances de ir para a esquerda. Gire a seta com ← e →, veja a chance no painel, e quando achar o ângulo, fixe e solte 20 bolinhas para conferir.',
    ],
    goal: 'Ajuste o ângulo para a chance pedida e solte 20 bolinhas para conferir.',
  },
  {
    id: 'plinko-do-bit',
    kind: 'game',
    title: 'O plinko do Bit',
    rows: 6,
    reward: 4,
    intro: [
      'Agora é jogo de verdade. O tabuleiro tem 6 fileiras e 7 baldes. Em cada rodada o Bit escolhe um balde-alvo e você tem 4 bolinhas. Cada bolinha que cair no alvo vale 1 quanta.',
      'O balde k é onde caem as bolinhas que foram k vezes para a direita em 6 sorteios. Para mirar no balde 4, a chance de ir para a direita em cada pino deve ficar perto de 4/6, cerca de 67%. O painel mostra a chance de acertar o alvo com o seu ângulo atual: procure o ângulo que a deixa mais alta.',
      'Mesmo no melhor ângulo, a sorte decide cada bolinha: 35% de chance não é garantia. A probabilidade diz o que é mais provável, não o que é certo. Você pode jogar quantas rodadas quiser.',
    ],
    goal: 'Mire nos baldes-alvo ajustando o ângulo entre uma bolinha e outra.',
  },
]

/** Carta entregue quando todas as etapas estão concluídas. */
export const FINAL_CARD = 'moeda-do-bit'
/** Índice da etapa repetível. */
export const REPEAT_INDEX = LEVELS.length - 1
