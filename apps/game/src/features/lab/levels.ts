import { H, QuantumState, X, Z, type Gate } from '@ondara/quantum'

export type GateName = 'X' | 'H' | 'Z'

export interface GateInfo {
  readonly gate: Gate
  readonly label: string
}

/** Portas que o laboratório pode oferecer. */
export const GATES: Readonly<Record<GateName, GateInfo>> = {
  X: { gate: X, label: 'Troca o 0 pelo 1 (e o 1 pelo 0).' },
  H: { gate: H, label: 'Cria uma superposição, ou desfaz uma.' },
  Z: { gate: Z, label: 'Vira o sinal da fase do 1. Não muda as chances.' },
}

const EPSILON = 0.001

export interface Level {
  readonly id: string
  /** Portas disponíveis nesta fase. */
  readonly gates: readonly GateName[]
  /** Uma sequência que resolve a fase (usada nos testes e na dica). */
  readonly solution: readonly GateName[]
  /** Carta entregue ao concluir a fase pela primeira vez. */
  readonly card?: string
  readonly goal: (state: QuantumState) => boolean
}

/** Todo puzzle começa com o Ket "dormindo": o qubit em |0>. */
export const LEVELS: readonly Level[] = [
  {
    id: 'acordar',
    gates: ['X'],
    solution: ['X'],
    goal: (state) => state.probabilityOfOne(0) > 1 - EPSILON,
  },
  {
    id: 'meio-a-meio',
    gates: ['H'],
    solution: ['H'],
    card: 'superposicao',
    goal: (state) => Math.abs(state.probabilityOfOne(0) - 0.5) < EPSILON,
  },
  {
    id: 'ondas',
    gates: ['H', 'Z'],
    solution: ['H', 'Z', 'H'],
    card: 'interferencia',
    goal: (state) => state.probabilityOfOne(0) > 1 - EPSILON,
  },
]

/** Carta entregue quando todas as fases estão concluídas. */
export const FINAL_CARD = 'ket'

/** Estado do qubit depois de aplicar as portas, em ordem, a partir de |0>. */
export function run(applied: readonly GateName[]): QuantumState {
  return applied.reduce(
    (state, name) => state.applyGate(GATES[name].gate, 0),
    QuantumState.basis(1),
  )
}

export interface LevelText {
  readonly title: string
  readonly story: string
  readonly goal: string
  /** Primeiro passo sugerido ao entrar na fase. */
  readonly start: string
  readonly hint: string
  readonly success: string
  readonly failure: string
}

/** Textos em português. Ficam separados da lógica para facilitar a tradução depois. */
export const TEXTS: Readonly<Record<string, LevelText>> = {
  acordar: {
    title: 'Acorde o Ket',
    story:
      'O Ket está dormindo. No laboratório isso se escreve |0⟩. Para acordá-lo, |1⟩, use a porta X: ela troca o 0 pelo 1.',
    goal: 'Deixe o Ket acordado com certeza.',
    start: 'Aperte a porta X e veja o Ket mudar.',
    hint: 'Aperte X uma vez e abra a caixa.',
    success: 'Aberta! O Ket saiu miando. Com certeza: toda medição dá 1.',
    failure: 'O Ket continuou dormindo. Tente de novo.',
  },
  'meio-a-meio': {
    title: 'Nem dormindo, nem acordado',
    story:
      'A porta H não escolhe um lado: ela coloca o Ket numa superposição. Antes de abrir a caixa, ele é um pouco dormindo e um pouco acordado.',
    goal: 'Deixe 50% de chance para cada lado e abra a caixa.',
    start: 'Aperte H: o Ket vira um fantasma duplo, metade em cada lado.',
    hint: 'Uma única porta H resolve.',
    success:
      'Cada vez que a caixa abre, o resultado é sorteado. O meio a meio só aparece quando você repete muitas vezes.',
    failure: 'Era para ficar meio a meio. Tente de novo.',
  },
  ondas: {
    title: 'Duas ondas que se anulam',
    story:
      'Agora só há as portas H e Z. A Z não muda as chances, só vira o sinal da fase (olhe o ponteiro). Mas, depois de uma superposição, a fase muda o que a próxima H faz: as ondas se somam ou se anulam.',
    goal: 'Deixe o Ket acordado com certeza, sem usar a porta X.',
    start: 'Comece com H, depois Z, depois H. Olhe o ponteiro da fase girar.',
    hint: 'Tente H, depois Z, depois H.',
    success:
      'Interferência! As possibilidades de dormir se anularam e só sobrou a de acordar, sem nenhuma porta X.',
    failure: 'O Ket não acordou por completo. Tente de novo.',
  },
}
