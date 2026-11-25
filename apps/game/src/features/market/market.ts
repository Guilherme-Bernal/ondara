import type { Random } from '@ondara/quantum'

export type Speaker = 'erdos' | 'backus'

export interface StockItem {
  readonly card: string
  readonly price: number
}

/** O que a dupla vende: cartas de gente que existiu. O preço segue a raridade. */
export const STOCK: readonly StockItem[] = [
  { card: 'fortran', price: 6 },
  { card: 'ada-lovelace', price: 12 },
  { card: 'euler', price: 12 },
  { card: 'mendeleev', price: 12 },
  { card: 'dirac', price: 12 },
  { card: 'feynman', price: 12 },
  { card: 'turing', price: 25 },
  { card: 'marie-curie', price: 25 },
  { card: 'emmy-noether', price: 25 },
]

/** Desconto do cupom ganho no desafio de palavras. */
export const COUPON_DISCOUNT = 0.3

/** Preço com cupom, arredondado para cima (nunca menos de 1). */
export const discounted = (price: number): number =>
  Math.max(1, Math.ceil(price * (1 - COUPON_DISCOUNT)))

export interface Question {
  readonly id: string
  readonly speaker: Speaker
  readonly prompt: string
  readonly options: readonly string[]
  /** Índice da resposta certa em `options`. */
  readonly answer: number
  /** Curiosidade mostrada depois da resposta. */
  readonly fact: string
}

export const QUESTIONS: readonly Question[] = [
  {
    id: 'epsilon',
    speaker: 'erdos',
    prompt: 'Para o Erdős, o que é um "epsilon"?',
    options: ['Uma criança', 'Um erro de conta', 'Uma moeda pequena', 'Um colega de trabalho'],
    answer: 0,
    fact: 'Na matemática, epsilon é uma quantidade tão pequena quanto se queira. O Erdős aplicou a ideia às crianças.',
  },
  {
    id: 'sam',
    speaker: 'erdos',
    prompt: 'Quem era o "Sam" na conversa dele?',
    options: ['A União Soviética', 'Os Estados Unidos', 'A Inglaterra', 'O seu cachorro'],
    answer: 1,
    fact: 'Sam era o Tio Sam. A União Soviética era o Joe, uma referência a Stálin, e a Guerra Fria rendeu piadas aos dois.',
  },
  {
    id: 'joe',
    speaker: 'erdos',
    prompt: 'E o "Joe"?',
    options: ['O garçom do café', 'A União Soviética', 'Um vizinho', 'O Brasil'],
    answer: 1,
    fact: 'Era o apelido que ele dava à União Soviética. Ele viajava pelos dois lados da Guerra Fria, e isso lhe custou dores de cabeça com os vistos.',
  },
  {
    id: 'fascista',
    speaker: 'erdos',
    prompt: 'Quem era o "Fascista Supremo"?',
    options: ['O presidente do clube de xadrez', 'Deus', 'Um professor chato', 'O Backus'],
    answer: 1,
    fact: 'Ele implicava com Deus por esconder as provas e dizia que o Fascista Supremo guarda as mais elegantes num livro.',
  },
  {
    id: 'livro',
    speaker: 'erdos',
    prompt: 'O que o "Livro" guardaria, segundo o Erdős?',
    options: [
      'Receitas de bolo',
      'As demonstrações mais elegantes',
      'Os nomes dos matemáticos',
      'As contas de luz',
    ],
    answer: 1,
    fact: 'O Livro é uma imagem dele, e dois matemáticos, Aigner e Ziegler, usaram a ideia no título de uma coleção de provas bonitas.',
  },
  {
    id: 'ruido',
    speaker: 'erdos',
    prompt: 'Para ele, "ruído" era...',
    options: ['Música', 'Um teorema errado', 'Uma plateia barulhenta', 'O telefone'],
    answer: 0,
    fact: 'Segundo a lenda, a música não passava de barulho. Matemática era a música dele, e ele a fazia em qualquer lugar.',
  },
  {
    id: 'veneno',
    speaker: 'erdos',
    prompt: 'E "veneno"?',
    options: ['Café forte', 'Álcool', 'Chá de ervas', 'Remédio'],
    answer: 1,
    fact: 'Ele não bebia álcool, mas bebia café sem parar. A frase que se atribui a um colega, de que matemático é máquina de transformar café em teoremas, cai bem nele.',
  },
  {
    id: 'pregar',
    speaker: 'erdos',
    prompt: 'Quando ele "pregava", estava...',
    options: ['Dando uma palestra', 'Pendurando quadros', 'Rezando', 'Discutindo com o Joe'],
    answer: 0,
    fact: 'Pregar era dar palestra. Ele não pagava hospedagem: dava palestras e problemas em troca de sofá.',
  },
  {
    id: 'morrer',
    speaker: 'erdos',
    prompt: 'Para o Erdős, "morrer" era...',
    options: ['Parar de fazer matemática', 'Ir dormir', 'Mudar de país', 'Ficar sem café'],
    answer: 0,
    fact: 'E "partir" era morrer de verdade. Ele publicou artigos até pouco antes de falecer, aos 83 anos.',
  },
  {
    id: 'numero-erdos',
    speaker: 'erdos',
    prompt: 'O que o "número de Erdős" mede?',
    options: [
      'Quantos artigos você escreveu',
      'A distância de colaboração até o Erdős',
      'Quanto café você bebe',
      'Sua idade em anos',
    ],
    answer: 1,
    fact: 'Quem escreveu um artigo com ele tem número 1. Quem escreveu com alguém de número 1, tem número 2, e assim por diante.',
  },
  {
    id: 'fortran-nome',
    speaker: 'backus',
    prompt: 'De onde vem o nome Fortran?',
    options: [
      'Formula Translation',
      'Fortress Transmission',
      'Formal Training',
      'Forward Transfer',
    ],
    answer: 0,
    fact: 'Formula Translation: a ideia era escrever fórmulas e deixar o computador traduzir para código de máquina.',
  },
  {
    id: 'fortran-ano',
    speaker: 'backus',
    prompt: 'Quando saiu o primeiro compilador Fortran?',
    options: ['1947', '1957', '1967', '1977'],
    answer: 1,
    fact: 'Foi em 1957, para o IBM 704, depois de cerca de três anos de trabalho da equipe do Backus.',
  },
  {
    id: 'fortran-maquina',
    speaker: 'backus',
    prompt: 'Em qual computador rodou o primeiro Fortran?',
    options: ['Apple II', 'ENIAC', 'IBM 704', 'Commodore 64'],
    answer: 2,
    fact: 'O IBM 704 era uma máquina de válvulas, rápida para a época, e uma das primeiras com ponto flutuante em hardware.',
  },
  {
    id: 'fortran-i-n',
    speaker: 'backus',
    prompt:
      'No Fortran antigo, o que significava começar o nome de uma variável com I, J, K, L, M ou N?',
    options: [
      'Era proibido',
      'Ela era inteira por padrão',
      'Ela era um texto',
      'Ela era uma constante',
    ],
    answer: 1,
    fact: 'Daí a piada: como GOD começa com G, Deus era real, a não ser que você o declarasse inteiro.',
  },
  {
    id: 'backus-turing',
    speaker: 'backus',
    prompt: 'Qual prêmio o Backus recebeu em 1977?',
    options: ['Nobel de Física', 'Prêmio Turing', 'Medalha Fields', 'Prêmio Abel'],
    answer: 1,
    fact: 'O Prêmio Turing é o "Nobel da computação". Na palestra, ele criticou a programação presa ao estilo de von Neumann, de uma instrução por vez.',
  },
  {
    id: 'bnf',
    speaker: 'backus',
    prompt: 'Para que serve a notação BNF?',
    options: [
      'Descrever a sintaxe de uma linguagem',
      'Calcular juros',
      'Compactar arquivos',
      'Desenhar mapas',
    ],
    answer: 0,
    fact: 'A Backus-Naur Form descreve as regras de uma gramática, e é usada até hoje para documentar linguagens de programação.',
  },
  {
    id: 'preguica',
    speaker: 'backus',
    prompt: 'Por que o Backus diz que criou o Fortran?',
    options: [
      'Para ganhar dinheiro',
      'Por preguiça de programar em código de máquina',
      'Para vencer o Erdős no xadrez',
      'Por ordem do governo',
    ],
    answer: 1,
    fact: 'Ele contava que boa parte do seu trabalho nasceu de querer evitar trabalho. Foi preguiça que trouxe a linguagem de alto nível.',
  },
]

export interface Problem {
  readonly id: string
  readonly title: string
  readonly text: string
  readonly options: readonly string[]
  readonly answer: number
  /** Quantas pagas na primeira vez que o problema é resolvido. */
  readonly reward: number
  readonly fact: string
}

/** As recompensas do Erdős: ele pagava por problemas, e aqui paga em quantas. */
export const PROBLEMS: readonly Problem[] = [
  {
    id: 'gauss',
    title: 'Soma de 1 a 100',
    text: 'Qual é a soma de todos os números de 1 a 100?',
    options: ['4950', '5050', '5100', '5500'],
    answer: 1,
    reward: 3,
    fact: 'Some o primeiro com o último (101), o segundo com o penúltimo (101) e assim por diante: 50 pares de 101. A história de que Gauss fez isso criança é popular, mas não é certa.',
  },
  {
    id: 'apertos',
    title: 'Apertos de mão',
    text: 'Seis pessoas se cumprimentam, cada par uma única vez. Quantos apertos de mão acontecem?',
    options: ['12', '15', '18', '30'],
    answer: 1,
    reward: 3,
    fact: 'Cada pessoa aperta cinco mãos, e cada aperto é contado duas vezes: 6 × 5 ÷ 2 = 15. É a contagem das arestas de um grafo completo.',
  },
  {
    id: 'pombos',
    title: 'Pombos e ninhos',
    text: 'Quantas pessoas você precisa reunir para garantir que duas façam aniversário no mesmo mês?',
    options: ['12', '13', '24', '366'],
    answer: 1,
    reward: 4,
    fact: 'É o princípio das casas de pombos: com 13 pessoas e 12 meses, algum mês se repete. O Erdős adorava esse tipo de raciocínio.',
  },
  {
    id: 'konigsberg',
    title: 'As sete pontes',
    text: 'Sete pontes ligam quatro regiões de Königsberg. Dá para cruzar todas exatamente uma vez?',
    options: [
      'Sim, de qualquer ponto',
      'Sim, só começando numa ilha',
      'Não, é impossível',
      'Só se uma ponte for removida',
    ],
    answer: 2,
    reward: 4,
    fact: 'Euler mostrou em 1736 que todas as regiões têm um número ímpar de pontes, e isso impede o percurso. Nasceu a teoria dos grafos.',
  },
  {
    id: 'primos',
    title: 'Primos até 20',
    text: 'Quantos números primos existem entre 1 e 20?',
    options: ['7', '8', '9', '10'],
    answer: 1,
    reward: 3,
    fact: 'São 2, 3, 5, 7, 11, 13, 17 e 19. Aos 19 anos o Erdős deu uma prova elegante de que sempre há um primo entre n e 2n.',
  },
  {
    id: 'bits',
    title: 'Bits de mil',
    text: 'Quantos bits são necessários para escrever o número 1000 em binário?',
    options: ['8', '9', '10', '11'],
    answer: 2,
    reward: 3,
    fact: '2⁹ vale 512 e 2¹⁰ vale 1024. O 1000 cabe em 10 bits, e é isso que o Shannon chamaria de informação.',
  },
  {
    id: 'dados',
    title: 'Dois dados',
    text: 'Ao jogar dois dados, qual é a chance de a soma ser 7?',
    options: ['1/12', '1/6', '1/9', '1/4'],
    answer: 1,
    reward: 3,
    fact: 'São 6 combinações em 36 possíveis: 1/6. Sete é a soma mais provável, por isso aparece tanto em jogos.',
  },
  {
    id: 'monty',
    title: 'As três portas',
    text: 'Há um prêmio atrás de uma de três portas. Você escolhe uma, e o apresentador abre outra, vazia. Qual a chance de ganhar se trocar de porta?',
    options: ['1/2', '1/3', '2/3', '1'],
    answer: 2,
    reward: 6,
    fact: 'A chance é 2/3. Dizem que o Erdős só aceitou a resposta depois de ver uma simulação no computador.',
  },
]

/** Sorteia `count` perguntas diferentes do conjunto, tirando uma por vez de um monte. */
export function pickQuestions(random: Random, count: number): Question[] {
  const pool = [...QUESTIONS]
  const picked: Question[] = []
  while (picked.length < count && pool.length > 0) {
    picked.push(...pool.splice(Math.floor(random() * pool.length), 1))
  }
  return picked
}
