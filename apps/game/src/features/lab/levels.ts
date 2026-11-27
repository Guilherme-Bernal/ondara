import { H, QuantumState, S, T, X, Z, type Gate } from '@ondara/quantum'

export type GateName = 'X' | 'H' | 'Z' | 'S' | 'T' | 'CNOT'

/** Um passo do circuito. Na CNOT, `target` é o qubit invertido e o controle é o outro qubit. */
export interface Step {
  readonly gate: GateName
  readonly target: 0 | 1
}

export interface GateInfo {
  /** Porta de 1 qubit (a CNOT usa X controlado). */
  readonly gate: Gate
  readonly name: string
  /** O que ela faz com a seta na esfera de Bloch, em uma frase. */
  readonly effect: string
}

/** Portas que o laboratório pode oferecer. */
export const GATES: Readonly<Record<GateName, GateInfo>> = {
  X: {
    gate: X,
    name: 'X',
    effect:
      'Meia-volta em torno do eixo x: leva a seta de um polo ao outro, o 0 vira 1 e o 1 vira 0.',
  },
  H: {
    gate: H,
    name: 'H',
    effect:
      'Leva a seta do polo ao equador (superposição meio a meio), e do equador de volta ao polo.',
  },
  Z: {
    gate: Z,
    name: 'Z',
    effect:
      'Meia-volta em torno do eixo vertical: os polos ficam onde estão, então as chances de 0 e 1 não mudam, só a fase.',
  },
  S: {
    gate: S,
    name: 'S',
    effect: 'Um quarto de volta (90°) em torno do eixo vertical: muda a fase sem mudar as chances.',
  },
  T: {
    gate: T,
    name: 'T',
    effect:
      'Um oitavo de volta (45°) em torno do eixo vertical: a menor mudança de fase que o laboratório oferece.',
  },
  CNOT: {
    gate: X,
    name: 'CNOT',
    effect: 'Inverte o qubit alvo só se o qubit controle for 1. É a porta que liga os dois qubits.',
  },
}

export interface Level {
  readonly id: string
  readonly qubits: 1 | 2
  /** Portas disponíveis nesta fase. */
  readonly gates: readonly GateName[]
  /** Máximo de passos no circuito. */
  readonly maxSteps: number
  /** Estado que o circuito precisa produzir. */
  readonly target: QuantumState
  /** Uma sequência que resolve a fase (usada nos testes). */
  readonly solution: readonly Step[]
  /** Carta entregue ao concluir a fase pela primeira vez. */
  readonly card?: string
}

const ket = (...gates: Gate[]): QuantumState =>
  gates.reduce((state, gate) => state.applyGate(gate, 0), QuantumState.basis(1))

const step = (gate: GateName, target: 0 | 1 = 0): Step => ({ gate, target })

/** Todo puzzle começa com o Ket "dormindo": os qubits em |0>. */
export const LEVELS: readonly Level[] = [
  {
    id: 'acordar',
    qubits: 1,
    gates: ['X'],
    maxSteps: 4,
    target: ket(X),
    solution: [step('X')],
  },
  {
    id: 'meio-a-meio',
    qubits: 1,
    gates: ['H'],
    maxSteps: 4,
    target: ket(H),
    solution: [step('H')],
    card: 'superposicao',
  },
  {
    id: 'fase',
    qubits: 1,
    gates: ['H', 'S', 'Z'],
    maxSteps: 5,
    target: ket(H, S),
    solution: [step('H'), step('S')],
    card: 'esfera-de-bloch',
  },
  {
    id: 'ondas',
    qubits: 1,
    gates: ['H', 'Z'],
    maxSteps: 5,
    target: ket(X),
    solution: [step('H'), step('Z'), step('H')],
    card: 'interferencia',
  },
  {
    id: 'mire',
    qubits: 1,
    gates: ['H', 'S', 'T', 'Z', 'X'],
    maxSteps: 6,
    target: ket(H, S, T),
    solution: [step('H'), step('S'), step('T')],
  },
  {
    id: 'par',
    qubits: 2,
    gates: ['X', 'CNOT'],
    maxSteps: 4,
    target: QuantumState.basis(2, 3),
    solution: [step('X', 0), step('CNOT', 1)],
  },
  {
    id: 'emaranhar',
    qubits: 2,
    gates: ['H', 'X', 'Z', 'CNOT'],
    maxSteps: 5,
    target: QuantumState.basis(2).applyGate(H, 0).applyGate(X, 1, [0]),
    solution: [step('H', 0), step('CNOT', 1)],
    card: 'estado-de-bell',
  },
]

/** Carta entregue quando todas as fases estão concluídas. */
export const FINAL_CARD = 'ket'

/** Estado do circuito depois de aplicar os passos, em ordem, a partir de |0...0>. */
export function run(steps: readonly Step[], qubits: 1 | 2 = 1): QuantumState {
  return steps.reduce((state, current) => {
    if (current.gate === 'CNOT') {
      return state.applyGate(X, current.target, [current.target === 0 ? 1 : 0])
    }
    return state.applyGate(GATES[current.gate].gate, current.target)
  }, QuantumState.basis(qubits))
}

/** Quanto dois estados se parecem: 1 = iguais (a fase global não conta). */
export function fidelity(a: QuantumState, b: QuantumState): number {
  let re = 0
  let im = 0
  for (let index = 0; index < a.dimension; index++) {
    const x = a.amplitude(index)
    const y = b.amplitude(index)
    // conj(y) · x
    re += y.re * x.re + y.im * x.im
    im += y.re * x.im - y.im * x.re
  }
  return re * re + im * im
}

/** O circuito produz o estado pedido? */
export function goalMet(level: Level, steps: readonly Step[]): boolean {
  return fidelity(run(steps, level.qubits), level.target) > 0.9999
}

export interface LevelText {
  readonly title: string
  /** Páginas da explicação mostrada ao entrar na fase. */
  readonly intro: readonly string[]
  readonly goal: string
  readonly hint: string
  readonly success: string
  readonly failure: string
}

/** Textos em português. Ficam separados da lógica para facilitar a tradução depois. */
export const TEXTS: Readonly<Record<string, LevelText | undefined>> = {
  acordar: {
    title: 'Acorde o Ket',
    intro: [
      'O Ket está dormindo na caixa. Na linguagem quântica, o estado dele é |0⟩ (lê-se "ket zero"). Acordado, ele é |1⟩. Esses são os dois estados básicos de um qubit, o bit quântico.',
      'À direita há a esfera de Bloch: uma forma de enxergar o estado de um qubit como uma seta dentro de uma esfera. O polo de cima é o |0⟩ e o polo de baixo é o |1⟩. Arraste a esfera para girá-la.',
      'Um circuito é uma sequência de portas: cada porta gira a seta. A porta X dá meia-volta e leva a seta de um polo ao outro. Aperte X, veja a seta girar e depois abra a caixa.',
    ],
    goal: 'Leve a seta até o polo de baixo (o alvo azul) e abra a caixa.',
    hint: 'Uma única porta X resolve.',
    success: 'Com a seta num polo, o resultado é certo: toda medição dá 1.',
    failure: 'A seta não chegou ao alvo azul. Desfaça e tente de novo.',
  },
  'meio-a-meio': {
    title: 'Nem dormindo, nem acordado',
    intro: [
      'Um qubit também pode apontar para o meio da esfera. Aí ele está numa superposição: não é nem 0 nem 1, e sim uma combinação dos dois.',
      'A porta H (de Hadamard) faz isso: ela leva a seta do polo de cima ao equador. Ali ela aponta para |+⟩, a superposição meio a meio, que dá 50% de chance de medir 0 e 50% de medir 1.',
      'Medir é abrir a caixa: o resultado é sorteado segundo essas chances. O 50% só aparece quando você repete muitas vezes, e por isso o laboratório abre 20 caixas iguais para você ver.',
    ],
    goal: 'Leve a seta até |+⟩ (o alvo azul no equador) e abra a caixa.',
    hint: 'Uma única porta H resolve.',
    success: 'Cada caixa dá um resultado sorteado, mas a conta fecha perto de meio a meio.',
    failure: 'A seta não chegou ao alvo azul. Desfaça e tente de novo.',
  },
  fase: {
    title: 'A fase: o que a medição não vê',
    intro: [
      'No equador, a seta pode apontar para vários lugares e todos dão 50% de 0 e 50% de 1. O que muda de um para o outro é o ângulo em volta do eixo vertical. Esse ângulo se chama fase.',
      'As portas Z, S e T giram a seta em torno do eixo vertical: Z dá meia-volta (180°), S um quarto (90°) e T um oitavo (45°). Nos polos elas não fazem nada visível, porque o ponteiro já está sobre o eixo.',
      'A fase não muda as chances de 0 e 1, mas é a alma do computador quântico: ela decide como as possibilidades se somam ou se anulam depois. Esse desenho da seta numa esfera foi proposto por Felix Bloch.',
    ],
    goal: 'Leve a seta até |+i⟩ (o alvo azul, um quarto de volta do |+⟩).',
    hint: 'Primeiro H para ir ao equador, depois uma porta que gira 90°.',
    success: 'Veja: as chances continuam 50% e 50%. O que mudou foi a fase.',
    failure: 'A seta não chegou ao alvo azul. Confira quanto cada porta gira.',
  },
  ondas: {
    title: 'Duas ondas que se anulam',
    intro: [
      'Agora só há as portas H e Z. O Ket precisa acordar, indo para |1⟩, mas sem a porta X.',
      'A ideia: H leva ao equador, Z muda a fase (gira a seta meia-volta em torno do eixo vertical) e um segundo H desfaz a superposição. Mas o que o segundo H faz depende da fase!',
      'Isso é interferência: as possibilidades se comportam como ondas, que podem se somar ou se anular. Com a fase certa, a possibilidade de voltar ao 0 se anula e só sobra o 1.',
    ],
    goal: 'Leve a seta ao polo de baixo usando só H e Z.',
    hint: 'Tente H, depois Z, depois H.',
    success:
      'Interferência! A possibilidade de dormir se anulou e sobrou só a de acordar, sem nenhuma porta X.',
    failure: 'O Ket não acordou por completo. Tente de novo.',
  },
  mire: {
    title: 'Mire na esfera',
    intro: [
      'Agora é livre: você tem H, S, T, Z e X, e um alvo no equador que não é nenhum dos pontos que você já viu.',
      'Pense em ângulos. Depois do H a seta aponta para |+⟩, no ângulo 0°. S gira 90° e T gira 45°, sempre no mesmo sentido. Olhe de onde o alvo está e some os giros.',
      'Arraste a esfera para olhar o alvo de cima, se isso ajudar.',
    ],
    goal: 'Leve a seta até o alvo azul, um pouco além de |+i⟩.',
    hint: 'H leva ao equador. Depois some 90° e 45° para chegar a 135°.',
    success: 'Você chegou ao ponto exato somando giros de fase.',
    failure: 'A seta não chegou ao alvo azul. Conte os graus: S = 90° e T = 45°.',
  },
  par: {
    title: 'Dois qubits e a porta CNOT',
    intro: [
      'Agora há dois qubits, cada um com a sua esfera, q0 e q1. Os dois começam dormindo, em |00⟩.',
      'A porta CNOT liga os dois: ela inverte o qubit alvo, mas só se o qubit controle estiver em 1. Se o controle for 0, ela não faz nada. É uma pergunta feita no meio do circuito: "se aquele for 1, vire este".',
      'Escolha o qubit em que cada porta atua (q0 ou q1). Para a CNOT, o escolhido é o alvo e o outro é o controle.',
    ],
    goal: 'Leve os dois qubits ao polo de baixo, |11⟩.',
    hint: 'Acorde o q0 com X e depois use a CNOT com alvo q1.',
    success: 'O q1 só acordou porque o q0 estava acordado: a CNOT copiou o 1.',
    failure: 'Os dois qubits não chegaram ao polo de baixo. Veja se o controle estava em 1.',
  },
  emaranhar: {
    title: 'Emaranhamento',
    intro: [
      'Agora o truque mais famoso: coloque o q0 em superposição com H e depois use a CNOT com o q0 como controle. O q1 vai "decidir" junto com ele.',
      'Veja o que acontece com as setas: elas encolhem até o centro das esferas! Isso mostra que cada qubit, sozinho, ficou totalmente incerto (50% e 50%), e que a informação passou a viver na relação entre os dois.',
      'É o emaranhamento: o par é um só sistema, e as medições vão combinar sempre (00 ou 11), mesmo que nenhum dos dois tenha um valor próprio antes de medir. Einstein estranhou, e John Bell mostrou como testar.',
    ],
    goal: 'Prepare o estado de Bell (|00⟩ + |11⟩)/√2 e abra a caixa várias vezes.',
    hint: 'H no q0, depois CNOT com alvo q1.',
    success:
      'Só saíram 00 ou 11, nunca 01 nem 10. Os dois qubits combinam, e isso é emaranhamento.',
    failure: 'O par ainda não está emaranhado. Use H no q0 e depois a CNOT.',
  },
}
