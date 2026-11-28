import { ADDER_PUZZLES, GATE_PUZZLES, type Puzzle } from './logic'

export type LevelKind = 'drive' | 'logic' | 'channel'

export interface BitLevel {
  readonly id: string
  readonly kind: LevelKind
  readonly title: string
  /** Quantos interruptores a etapa tem (só nas etapas de contar em binário). */
  readonly bits: number
  /** Valores que o jogador precisa formar, em ordem (só nas etapas de contar). */
  readonly targets: readonly number[]
  /** Desafios de circuito, em ordem (só nas etapas de portas). */
  readonly puzzles: readonly Puzzle[]
  /** Páginas da explicação, mostradas antes de jogar e na ajuda. */
  readonly lesson: readonly string[]
  readonly goal: string
  /** Carta entregue ao concluir a etapa. */
  readonly card?: string
}

/** O byte da mensagem de cada rodada da etapa do canal: K, E, T. */
export const MESSAGE_BYTES: readonly number[] = [75, 69, 84]

/** Última etapa: o desafio do Shannon só termina com ela. */
export const FINAL_CARD = 'teorema-do-canal'

/** As etapas do desafio do Shannon. Cada uma concluída deixa o mapa mais nítido. */
export const LEVELS: readonly BitLevel[] = [
  {
    id: 'interruptor',
    kind: 'drive',
    title: 'O bit',
    bits: 1,
    targets: [1, 0],
    puzzles: [],
    lesson: [
      'Um bit é a menor peça de informação: um interruptor com só dois estados. Desligado vale 0, ligado vale 1.',
      'Aqui o sinal corre pelo fio como a eletricidade de verdade. Com o interruptor em 1 o fio brilha e a lâmpada acende. Em 0, tudo apaga.',
      'Em 1937 o Shannon percebeu que interruptores assim, ligados do jeito certo, conseguem fazer contas e lógica. É a base de todo computador, do relógio ao celular.',
    ],
    goal: 'Ligue o interruptor (1) e depois desligue (0). Clique na alavanca ou aperte 1.',
  },
  {
    id: 'binario',
    kind: 'drive',
    title: 'Bits viram números',
    bits: 4,
    targets: [5, 9, 14],
    puzzles: [],
    lesson: [
      'Com vários bits em fila dá para contar. Cada casa vale o dobro da casa à direita: 8, 4, 2 e 1.',
      'O número é a soma das casas ligadas. Ligadas as casas 4 e 1, por exemplo, o visor mostra 4 + 1 = 5.',
      'Com 4 bits dá para formar de 0 a 15, ou seja, 16 números. Cada bit a mais dobra essa quantidade.',
    ],
    goal: 'Forme os números pedidos ligando as casas certas. Teclas 1 a 4 ou clique nas alavancas.',
  },
  {
    id: 'byte',
    kind: 'drive',
    title: 'Um byte, uma letra',
    bits: 8,
    targets: [75, 69, 84],
    puzzles: [],
    lesson: [
      'Oito bits formam um byte, e as casas agora valem 128, 64, 32, 16, 8, 4, 2 e 1. Um byte forma de 0 a 255.',
      'Um byte também pode guardar uma letra, porque cada letra tem um número combinado. O K vale 75, o E vale 69 e o T vale 84.',
      'É assim que um computador guarda qualquer texto: uma fileira de bytes, um por letra.',
    ],
    goal: 'Escreva K, E, T (o nome do Ket): forme 75, 69 e 84. Teclas 1 a 8 ou clique nas alavancas.',
  },
  {
    id: 'portas',
    kind: 'logic',
    title: 'Portas lógicas',
    bits: 0,
    targets: [],
    puzzles: GATE_PUZZLES,
    lesson: [
      'Uma porta lógica é um bloco que recebe bits e devolve um bit, seguindo uma regra fixa. Nos relés do Shannon, cada porta era feita de interruptores ligados de um jeito especial.',
      'NÃO inverte o bit. E só dá 1 se todas as entradas forem 1. OU dá 1 se pelo menos uma for 1. XOR (ou exclusivo) dá 1 se as entradas forem diferentes.',
      'Em cada desafio, a tabela da verdade lista todas as combinações de entrada e o que a lâmpada deve fazer. Escolha a porta, mexa nos interruptores para ver o sinal correr e aperte Testar: a bancada roda todas as combinações e mostra onde errou.',
    ],
    goal: 'Escolha a porta certa em cada circuito e passe no teste de todas as combinações.',
    card: 'portas-logicas',
  },
  {
    id: 'somador',
    kind: 'logic',
    title: 'Somando com portas',
    bits: 0,
    targets: [],
    puzzles: ADDER_PUZZLES,
    lesson: [
      'Somar em binário é igual a somar no papel, só que com 0 e 1: 0+0=0, 0+1=1, 1+0=1 e 1+1=10 (dois, escrito "10" em binário).',
      'Repare que 1+1 gera DOIS bits. O da direita é a SOMA e o da esquerda é o VAI-UM. A soma é 1 quando as entradas são diferentes (XOR). O vai-um é 1 só quando as duas são 1 (E).',
      'Essas duas portas formam um meio-somador. Juntando dois meios-somadores e uma porta OU, nasce o somador completo, que também recebe o vai-um da casa ao lado. Encadeando somadores, o computador soma números de qualquer tamanho. É assim que a calculadora do seu celular funciona.',
    ],
    goal: 'Monte o meio-somador e depois o somador completo, e passe nos testes.',
    card: 'somador-de-reles',
  },
  {
    id: 'ruido',
    kind: 'channel',
    title: 'Mensagem com ruído',
    bits: 0,
    targets: [],
    puzzles: [],
    lesson: [
      'Toda mensagem mandada por fio, rádio ou internet sofre ruído: de vez em quando um bit vira ao contrário no caminho. Um único bit trocado já muda a letra inteira.',
      'Em 1948 o Shannon provou algo surpreendente: dá para comunicar sem erro mesmo por um canal ruidoso, desde que se mande informação a mais, a redundância.',
      'O jeito mais simples é repetir. Cada bit vai 3 vezes, e quem recebe faz uma votação: o valor que aparecer mais vezes vence. Para enganar a votação, o ruído teria de acertar 2 cópias do mesmo bit. O preço é mandar 3 vezes mais bits.',
      'Neste canal, cada envio tem 2 bits virados ao acaso. Mande o K, o E e o T até chegarem certinhos.',
    ],
    goal: 'Entregue K, E e T sem erro. Escolha enviar normal (1×) ou com repetição (3×).',
    card: FINAL_CARD,
  },
]
