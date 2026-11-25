export type LevelKind = 'switch' | 'number' | 'search' | 'byte'

export interface BitLevel {
  readonly id: string
  readonly kind: LevelKind
  readonly title: string
  /** Quantos interruptores a etapa tem (0 no jogo de perguntas). */
  readonly bits: number
  /** Valores que o jogador precisa formar, em ordem. */
  readonly targets: readonly number[]
  /** Explicação curta, um parágrafo por item. */
  readonly lesson: readonly string[]
  readonly goal: string
}

/** As etapas do desafio do Shannon. Cada uma concluída limpa uma parte do mapa. */
export const LEVELS: readonly BitLevel[] = [
  {
    id: 'interruptor',
    kind: 'switch',
    title: 'O bit',
    bits: 1,
    targets: [1, 0],
    lesson: [
      'Um bit é a menor peça de informação: um interruptor que só tem dois estados, 0 (desligado) ou 1 (ligado).',
      'Todo computador, do relógio ao celular, guarda tudo com esses interruptores.',
    ],
    goal: 'Ligue o interruptor (1) e depois desligue (0).',
  },
  {
    id: 'binario',
    kind: 'number',
    title: 'Bits viram números',
    bits: 4,
    targets: [5, 9, 14],
    lesson: [
      'Com vários bits em fila dá para contar. Cada casa vale o dobro da casa à direita: 8, 4, 2, 1.',
      'O número é a soma das casas ligadas. Ligados o 4 e o 1, por exemplo, dão 4 + 1 = 5.',
    ],
    goal: 'Forme os números pedidos ligando as casas certas.',
  },
  {
    id: 'perguntas',
    kind: 'search',
    title: 'Informação é pergunta',
    bits: 0,
    targets: [],
    lesson: [
      'O Shannon percebeu que informação se mede em perguntas de sim ou não. Cada resposta vale 1 bit.',
      'Um número de 0 a 15 está escondido. Escolha um número e pergunte se o secreto é menor que ele. Uma boa pergunta corta as possibilidades pela metade.',
    ],
    goal: 'Ache o número secreto em 4 perguntas ou menos.',
  },
  {
    id: 'byte',
    kind: 'byte',
    title: 'Um byte, uma letra',
    bits: 8,
    targets: [75, 69, 84],
    lesson: [
      'Oito bits formam um byte, e um byte pode guardar uma letra: cada letra tem um número combinado.',
      'O K vale 75, o E vale 69 e o T vale 84. É assim que um computador guarda texto.',
    ],
    goal: 'Escreva K, E, T (o nome do Ket) formando 75, 69 e 84.',
  },
]
