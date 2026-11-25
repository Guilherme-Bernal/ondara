/** Valor de uma fileira de bits, do mais pesado (esquerda) ao menos pesado (direita). */
export function valueOf(bits: readonly number[]): number {
  return bits.reduce((total, bit) => total * 2 + bit, 0)
}

/** O peso de cada casa: para 4 bits, 8 4 2 1. */
export function placeValues(count: number): number[] {
  return Array.from({ length: count }, (_, index) => 2 ** (count - 1 - index))
}

/** Cópia da fileira com o bit `index` trocado (0 vira 1 e 1 vira 0). */
export function toggled(bits: readonly number[], index: number): number[] {
  return bits.map((bit, i) => (i === index ? 1 - bit : bit))
}

/** A letra (ASCII) que um valor representa, ou vazio se não for uma letra ou sinal imprimível. */
export function letterOf(value: number): string {
  return value >= 33 && value <= 126 ? String.fromCharCode(value) : ''
}

/** Estado do jogo de perguntas: o número secreto está em [lo, hi]. */
export interface Search {
  readonly secret: number
  readonly size: number
  readonly lo: number
  readonly hi: number
  readonly questions: number
}

export function startSearch(secret: number, size = 16): Search {
  return { secret, size, lo: 0, hi: size - 1, questions: 0 }
}

/** Quantas possibilidades ainda restam. */
export const remaining = (search: Search): number => search.hi - search.lo + 1

/** O número foi encontrado: só resta uma possibilidade. */
export const isFound = (search: Search): boolean => remaining(search) === 1

/** O mínimo de perguntas de sim ou não que sempre bastam (log2 do tamanho). */
export const optimalQuestions = (search: Search): number => Math.ceil(Math.log2(search.size))

/** Uma pergunta só ajuda se cortar o que ainda resta. */
export function isUseful(search: Search, threshold: number): boolean {
  return threshold > search.lo && threshold <= search.hi
}

/** Pergunta "o número é menor que `threshold`?" e devolve a resposta e o novo estado. */
export function ask(search: Search, threshold: number): { search: Search; yes: boolean } {
  const yes = search.secret < threshold
  const lo = yes ? search.lo : Math.max(search.lo, threshold)
  const hi = yes ? Math.min(search.hi, threshold - 1) : search.hi
  return { search: { ...search, lo, hi, questions: search.questions + 1 }, yes }
}
