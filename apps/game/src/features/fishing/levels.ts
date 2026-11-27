import type { Random } from '@ondara/quantum'

import { FREQUENCIES, type FishConfig } from './sim'

export interface FishingLevel {
  readonly id: string
  readonly title: string
  /** Páginas da explicação mostrada antes de jogar a etapa. */
  readonly intro: readonly string[]
  readonly goal: string
  /** Quantas ganhas ao concluir a etapa pela primeira vez. */
  readonly reward: number
  /** Quantas por peixe pescado, sempre (a pescaria é repetível). */
  readonly perCatch: number
  /** Carta histórica entregue ao concluir. */
  readonly card?: string
  /** Os peixes da etapa, em ordem. */
  readonly fish: (random: Random) => readonly FishConfig[]
}

const fixed =
  (...fish: FishConfig[]) =>
  (): readonly FishConfig[] =>
    fish

/** Peixes da pescaria repetível: sorteados, e cada um mais difícil que o anterior. */
function randomFish(random: Random): readonly FishConfig[] {
  return Array.from({ length: 5 }, (_, i) => {
    const freq = FREQUENCIES[Math.floor(random() * FREQUENCIES.length)] ?? 2
    return {
      freq,
      drift: 0.2 + 0.12 * i,
      jumpEvery: i < 2 ? 0 : 9 - i,
      hold: 2 + 0.25 * i,
      offset: i === 0 ? 0.5 : 1,
    }
  })
}

export const LEVELS: readonly FishingLevel[] = [
  {
    id: 'ondas-somam',
    title: 'Fase',
    reward: 3,
    perCatch: 0,
    card: 'experimento-de-young',
    intro: [
      'Tudo que vibra faz onda. O peixe faz a onda azul e a sua linha faz a onda roxa. Elas correm da direita para a esquerda no painel escuro.',
      'Quando duas ondas se encontram, elas se somam. A onda branca é essa soma. Se crista encontra crista, a soma fica o dobro de alta (interferência construtiva). Se crista encontra vale, uma anula a outra e a soma vira quase uma reta (interferência destrutiva).',
      'É a ideia do experimento de Young, que provou que a luz é onda. Aqui as frequências já são iguais, só a fase está errada (fase é o quanto uma onda está adiantada em relação à outra). Segure ← ou → para adiantar ou atrasar a onda roxa até ela coincidir com a azul. Com a onda branca grande, o peixe fisga: mantenha até a barra CAPTURA encher.',
    ],
    goal: 'Gire a fase e mantenha a sintonia até a barra de captura encher.',
    fish: fixed({ freq: 2, drift: 0, jumpEvery: 0, hold: 1.5, offset: 0 }),
  },
  {
    id: 'sintonia',
    title: 'Frequência',
    reward: 5,
    perCatch: 0,
    intro: [
      'Frequência é quantas vezes a onda sobe e desce por segundo (Hz). Se o peixe vibra mais rápido que a sua linha, as cristas deixam de coincidir.',
      'Aí as ondas ficam entrando e saindo de fase o tempo todo: a soma cresce, some, cresce de novo, e não dá para segurar a sintonia. Primeiro iguale a frequência com ↑ e ↓ (a seta amarela mostra o sentido). Só depois acerte a fase com ← e →.',
      'Se a linha ficar desafinada por muito tempo, ela estica (barra LINHA) e o peixe escapa. Nos primeiros segundos ela não estica, então use esse tempo para pensar.',
    ],
    goal: 'Pegue 2 peixes. Se a linha esticar demais, o peixe escapa.',
    fish: fixed(
      { freq: 3, drift: 0.2, jumpEvery: 0, hold: 2.5, offset: 0.5 },
      { freq: 2.5, drift: 0.3, jumpEvery: 0, hold: 2.5, offset: 1 },
    ),
  },
  {
    id: 'batimento',
    title: 'Batimento',
    reward: 8,
    perCatch: 0,
    intro: [
      'Quando duas frequências são quase iguais, mas não exatamente, a soma sobe e desce devagar. Isso é o batimento. É o que você ouve quando duas cordas de violão estão quase afinadas, e é assim que se afina de ouvido: ajusta até o batimento sumir.',
      'Agora o peixe muda de frequência de vez em quando. Quando a dica ▲ ou ▼ aparecer, é hora de reajustar com ↑ e ↓ e refazer a fase.',
    ],
    goal: 'Pegue 3 peixes que mudam de frequência.',
    fish: fixed(
      { freq: 2, drift: 0.4, jumpEvery: 7, hold: 2.5, offset: 1 },
      { freq: 3, drift: 0.5, jumpEvery: 6, hold: 3, offset: 1 },
      { freq: 2.5, drift: 0.6, jumpEvery: 6, hold: 3, offset: 1.5 },
    ),
  },
  {
    id: 'pescaria',
    title: 'Pescaria do Seu Maré',
    reward: 4,
    perCatch: 1,
    intro: [
      'Agora é serviço de verdade: o Seu Maré paga 1 quanta por peixe. São 5 peixes sorteados, do mais manso ao mais arisco, e dá para repetir quando quiser.',
      'As dicas só aparecem quando a linha começa a esticar. Você já sabe o resto: iguale a frequência, depois a fase.',
    ],
    goal: 'Pegue os 5 peixes. Cada um vale 1 quanta.',
    fish: randomFish,
  },
]

/** Carta entregue quando todas as etapas estão concluídas. */
export const FINAL_CARD = 'pescaria-de-ondas'
/** Índice da etapa repetível. */
export const REPEAT_INDEX = LEVELS.length - 1
