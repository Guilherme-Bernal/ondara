export interface Question {
  readonly id: string
  readonly prompt: string
  readonly options: readonly string[]
  /** Posição da resposta certa em `options`. */
  readonly answer: number
  readonly explanation: string
}

/** Perguntas do desafio do Shannon. Cada acerto limpa uma parte do mapa. */
export const QUESTIONS: readonly Question[] = [
  {
    id: 'bin-101',
    prompt: 'Em binário, quanto vale o número 101 no sistema decimal?',
    options: ['3', '5', '7', '101'],
    answer: 1,
    explanation: 'Cada casa vale o dobro da anterior: 4, 2, 1. Então 101 é 4 + 0 + 1 = 5.',
  },
  {
    id: 'bin-6',
    prompt: 'Como se escreve o 6 em binário?',
    options: ['101', '011', '110', '111'],
    answer: 2,
    explanation: '6 = 4 + 2, então ficam ligadas as casas do 4 e do 2 e desligada a do 1: 110.',
  },
  {
    id: 'bits-3',
    prompt: 'Quantos valores diferentes cabem em 3 bits?',
    options: ['3', '6', '8', '9'],
    answer: 2,
    explanation: 'Cada bit dobra as opções: 2 × 2 × 2 = 8, de 000 até 111.',
  },
  {
    id: 'busca-16',
    prompt:
      'Algo está escondido em uma de 16 regiões. Quantas perguntas de sim ou não bastam, no mínimo, para achar?',
    options: ['2', '4', '8', '16'],
    answer: 1,
    explanation:
      'Uma boa pergunta corta as opções pela metade: 16, 8, 4, 2, 1. São 4 perguntas, ou 4 bits.',
  },
  {
    id: 'soma',
    prompt: 'Quanto é 1 + 1 em binário?',
    options: ['2', '11', '10', '0'],
    answer: 2,
    explanation:
      'Só existem 0 e 1. Quando passa de 1, "vai um" para a casa seguinte: dá 10, que vale 2.',
  },
  {
    id: 'moeda',
    prompt: 'Uma moeda justa dá cara ou coroa. Quanta informação tem o resultado?',
    options: ['0 bits', '1 bit', '2 bits', '½ bit'],
    answer: 1,
    explanation:
      'Duas possibilidades igualmente prováveis valem exatamente 1 bit. O qubit, como o Ket, é o primo quântico dele: antes de medir pode ser 0 e 1 ao mesmo tempo.',
  },
]
