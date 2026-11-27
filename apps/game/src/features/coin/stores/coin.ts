import { createRng, type Random } from '@ondara/quantum'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'

import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import { chanceOfHeads } from '../coin'
import {
  BASE_BIAS,
  BET_BALLS,
  BIASES,
  CHANCE_MARGIN,
  CHECK_BALLS,
  FINAL_CARD,
  GAME_BALLS,
  GAME_ROUNDS,
  LEVELS,
  PER_HIT,
  QUBIT_TARGETS,
  REPEAT_INDEX,
  STUDY_BALLS,
  STUDY_RETRY,
  TURN_RATE,
  WARMUP_BALLS,
  type CoinLevel,
} from '../levels'
import {
  bucketChance,
  bucketOf,
  chanceRight,
  dropWithChance,
  dropWithQubit,
  flightSeconds,
  modeBucket,
  type Flight,
} from '../plinko'

const STORAGE_KEY = 'ondara:coin'
/** Intervalo entre bolinhas quando várias são soltas de uma vez. */
const SPAWN_EVERY = 0.12

function load(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter((id): id is string => LEVELS.some((level) => level.id === id))
  } catch {
    return []
  }
}

function save(ids: readonly string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Sem armazenamento: o progresso só vale nesta sessão.
  }
}

export type Tone = 'neutral' | 'good' | 'bad'
/** Em que ponto da etapa o jogador está: soltando bolinhas ou respondendo. */
export type Phase = 'drop' | 'answer' | 'testing'
export type TurnInput = -1 | 0 | 1

const percent = (value: number): string => `${String(Math.round(value))}%`

export const useCoinStore = defineStore('coin', () => {
  const journal = useJournalStore()
  const wallet = useWalletStore()
  const isOpen = ref(false)
  const completed = ref<string[]>(load())
  const levelIndex = ref(0)
  const levelDone = ref(false)
  /** Página da explicação em exibição (-1 = jogando). O tempo fica parado enquanto ela aparece. */
  const introPage = ref(-1)
  const message = ref('')
  const tone = ref<Tone>('neutral')
  /** Sobe a cada aviso, para o som reagir mesmo quando o texto se repete. */
  const tick = ref(0)
  /** Quantas ganhas ao concluir a etapa atual agora (0 se já tinha concluído antes). */
  const earned = ref(0)
  const phase = ref<Phase>('drop')

  /** Bolinhas que já caíram em cada balde. */
  const counts = ref<number[]>([])
  const landed = ref(0)
  /** Passos dados e quantos deles foram para a esquerda, para mostrar a proporção real. */
  const moves = ref(0)
  const leftMoves = ref(0)
  /** Bolinhas ainda por soltar e bolinhas no ar (não reativas: o painel as lê a cada quadro). */
  const pending = ref(0)
  const flights = shallowRef<Flight[]>([])
  /** Balde da aposta (etapa 1). */
  const bet = ref<number | undefined>()
  /** Chance de ir para a esquerda dos pinos (etapa 2, em %): é segredo até o jogador acertar. */
  const secretBias = ref<number>(BASE_BIAS)
  /** A partir de quantas bolinhas caídas o jogador pode responder (etapa 2). */
  const askAt = ref(STUDY_BALLS)
  /** Ângulo do qubit, em graus (etapas 3 e 4). */
  const theta = ref(90)
  /** Qual das chances pedidas é a da vez (etapa 3). */
  const targetIndex = ref(0)
  /** Etapa 4: rodada, bolinhas já soltas na rodada, acertos e balde-alvo. */
  const round = ref(0)
  const ballsThisRound = ref(0)
  const hits = ref(0)
  const target = ref(0)
  let verdict: (() => void) | undefined
  let spawnTimer = 0
  let nextId = 1
  let random: Random = createRng(Date.now())

  const level = computed<CoinLevel | undefined>(() => LEVELS.at(levelIndex.value))
  const rows = computed(() => level.value?.rows ?? 4)
  const done = computed(() => LEVELS.every((l) => completed.value.includes(l.id)))
  const firstOpen = computed(() => {
    const index = LEVELS.findIndex((l) => !completed.value.includes(l.id))
    return index === -1 ? LEVELS.length - 1 : index
  })
  /** Há bolinhas caindo ou esperando para cair. */
  const busy = computed(() => pending.value > 0 || flights.value.length > 0)
  const leftPercent = computed(() =>
    moves.value === 0 ? 0 : (leftMoves.value / moves.value) * 100,
  )
  /** Chance atual de cara (ir para a esquerda), em %, para o ângulo escolhido. */
  const headsChance = computed(() => chanceOfHeads(theta.value) * 100)
  /** Chance de acertar o balde-alvo com o ângulo atual (etapa 4). */
  const hitChance = computed(() => bucketChance(rows.value, target.value, chanceRight(theta.value)))
  const canAsk = computed(
    () => phase.value === 'answer' && !busy.value && !introActive() && !levelDone.value,
  )

  function introActive(): boolean {
    return introPage.value >= 0
  }

  function say(text: string, next: Tone): void {
    message.value = text
    tone.value = next
    tick.value++
  }

  function newTarget(): void {
    // Nunca pede os baldes das pontas, onde uma moeda totalmente inclinada acertaria sempre.
    target.value = 1 + Math.floor(random() * (rows.value - 1))
  }

  function clearBoard(): void {
    counts.value = Array.from({ length: rows.value + 1 }, () => 0)
    landed.value = 0
    moves.value = 0
    leftMoves.value = 0
    pending.value = 0
    flights.value = []
    verdict = undefined
    spawnTimer = 0
  }

  function resetLevel(): void {
    levelDone.value = false
    earned.value = 0
    message.value = ''
    tone.value = 'neutral'
    phase.value = 'drop'
    bet.value = undefined
    targetIndex.value = 0
    round.value = 0
    ballsThisRound.value = 0
    hits.value = 0
    theta.value = 90
    askAt.value = STUDY_BALLS
    const current = level.value
    introPage.value = current && current.intro.length > 0 ? 0 : -1
    clearBoard()
    if (current?.kind === 'biased') {
      secretBias.value = BIASES.filter((b) => b !== BASE_BIAS)[Math.floor(random() * 2)] ?? 75
    }
    if (current?.kind === 'game') newTarget()
  }

  function complete(): void {
    const current = level.value
    if (!current) return
    levelDone.value = true
    if (completed.value.includes(current.id)) return
    completed.value.push(current.id)
    save(completed.value)
    earned.value = current.reward
    wallet.earn(current.reward)
    if (done.value) journal.collect(FINAL_CARD)
  }

  function open(): void {
    levelIndex.value = done.value ? REPEAT_INDEX : firstOpen.value
    resetLevel()
    isOpen.value = true
  }

  function close(): void {
    isOpen.value = false
  }

  function select(index: number): void {
    if (index < 0 || index > firstOpen.value || index >= LEVELS.length) return
    levelIndex.value = index
    resetLevel()
  }

  /** Lança uma bolinha agora, usando as regras da etapa. */
  function launch(): void {
    const current = level.value
    if (!current) return
    const path =
      current.kind === 'qubit' || current.kind === 'game'
        ? dropWithQubit(rows.value, theta.value, random)
        : dropWithChance(
            rows.value,
            (current.kind === 'biased' ? secretBias.value : BASE_BIAS) / 100,
            random,
          )
    flights.value.push({ id: nextId++, path, bucket: bucketOf(path), t: 0 })
  }

  function lands(flight: Flight): void {
    counts.value[flight.bucket] = (counts.value[flight.bucket] ?? 0) + 1
    landed.value++
    moves.value += flight.path.length
    leftMoves.value += flight.path.filter((step) => step === 0).length
    if (level.value?.kind === 'game') onGameBall(flight)
    else afterLanding()
  }

  /** Chamado a cada bolinha que cai, para ver se já é hora de decidir. */
  function afterLanding(): void {
    if (pending.value > 0 || flights.value.length > 0) return
    const run = verdict
    verdict = undefined
    if (run) {
      run()
      return
    }
    const current = level.value
    if (current?.kind === 'fair' && phase.value === 'drop' && landed.value >= WARMUP_BALLS) {
      phase.value = 'answer'
      say(
        'Boa! Repare que o balde do meio está mais cheio. Agora aposte: qual balde recebe mais bolinhas em 40 lançamentos?',
        'good',
      )
    } else if (
      current?.kind === 'biased' &&
      phase.value === 'drop' &&
      landed.value >= askAt.value
    ) {
      phase.value = 'answer'
      say(
        `De ${String(moves.value)} passos, ${String(leftMoves.value)} foram para a esquerda (${percent(leftPercent.value)}). Qual é a chance verdadeira de cada pino?`,
        'neutral',
      )
    }
  }

  function onGameBall(flight: Flight): void {
    const hit = flight.bucket === target.value
    if (hit) {
      hits.value++
      wallet.earn(PER_HIT)
    }
    say(
      hit
        ? `Acertou o balde ${String(target.value)}! +${String(PER_HIT)} quanta.`
        : `Caiu no balde ${String(flight.bucket)}. O alvo era o ${String(target.value)}.`,
      hit ? 'good' : 'bad',
    )
    if (ballsThisRound.value >= GAME_BALLS && !busy.value) {
      if (round.value + 1 >= GAME_ROUNDS) {
        say(
          `Fim do jogo! Você acertou ${String(hits.value)} de ${String(GAME_ROUNDS * GAME_BALLS)} bolinhas.`,
          'good',
        )
        complete()
      } else {
        round.value++
        ballsThisRound.value = 0
        newTarget()
        clearBoard()
        say(`Próxima rodada! O novo alvo é o balde ${String(target.value)}.`, 'neutral')
      }
    }
  }

  /** Solta `count` bolinhas, uma a uma. */
  function drop(count: number): void {
    const current = level.value
    if (!current || levelDone.value || introActive() || phase.value === 'testing' || busy.value)
      return
    if (current.kind === 'qubit' || current.kind === 'game') return
    if (phase.value !== 'drop') return
    pending.value = count
    spawnTimer = 0
  }

  /** Etapa 1: aposta num balde e solta 40 bolinhas para conferir. */
  function placeBet(bucket: number): void {
    if (!canAsk.value || level.value?.kind !== 'fair') return
    if (bucket < 0 || bucket > rows.value) return
    bet.value = bucket
    clearBoard()
    phase.value = 'testing'
    say(
      `Aposta no balde ${String(bucket)}. Veja as ${String(BET_BALLS)} bolinhas caírem.`,
      'neutral',
    )
    verdict = () => {
      const guess = bet.value ?? 0
      const have = counts.value[guess] ?? 0
      const best = Math.max(...counts.value)
      if (guess === modeBucket(rows.value)) {
        say(
          `Acertou! O balde ${String(guess)} recebeu ${String(have)} de ${String(BET_BALLS)}. Ele junta 6 dos 16 caminhos possíveis, então é o mais provável.`,
          'good',
        )
        complete()
      } else {
        phase.value = 'answer'
        say(
          `O balde ${String(guess)} recebeu só ${String(have)} bolinhas (o mais cheio teve ${String(best)}). Ele tem menos caminhos até ele: conte quantos jeitos há de chegar lá. Tente outro balde.`,
          'bad',
        )
      }
    }
    pending.value = BET_BALLS
    spawnTimer = 0
  }

  /** Etapa 2: o jogador responde a chance de ir para a esquerda. */
  function answerBias(chance: number): void {
    if (!canAsk.value || level.value?.kind !== 'biased') return
    if (chance === secretBias.value) {
      say(
        `Isso! A chance verdadeira é ${String(chance)}%. Você mediu: ${percent(leftPercent.value)} dos passos foram para a esquerda. Foi assim, repetindo muitas vezes, que se descobriu como é cada moeda.`,
        'good',
      )
      complete()
    } else {
      phase.value = 'drop'
      askAt.value = landed.value + STUDY_RETRY
      say(
        `Não foi essa. Até agora ${percent(leftPercent.value)} dos passos foram para a esquerda (${String(leftMoves.value)} de ${String(moves.value)}). Solte mais ${String(STUDY_RETRY)} bolinhas, a amostra maior engana menos, e responda de novo.`,
        'bad',
      )
    }
  }

  function setTheta(degrees: number): void {
    theta.value = Math.min(180, Math.max(0, Math.round(degrees * 10) / 10))
  }

  /** Etapa 3: fixa o ângulo, solta 20 bolinhas e confere a chance pedida. */
  function lockAndDrop(): void {
    const current = level.value
    if (current?.kind !== 'qubit' || levelDone.value || introActive() || busy.value) return
    const wanted = QUBIT_TARGETS.at(targetIndex.value)
    if (wanted === undefined) return
    clearBoard()
    const chosen = headsChance.value
    const ok = Math.abs(chosen - wanted) <= CHANCE_MARGIN
    verdict = () => {
      const seen = `Nas ${String(CHECK_BALLS)} bolinhas, ${percent(leftPercent.value)} dos passos foram para a esquerda.`
      if (ok) {
        if (targetIndex.value + 1 >= QUBIT_TARGETS.length) {
          say(
            `${seen} A chance era ${chosen.toFixed(0)}% e você a acertou. Você controla o qubit!`,
            'good',
          )
          complete()
        } else {
          targetIndex.value++
          say(
            `${seen} Acertou ${String(wanted)}%! Próxima chance: ${String(QUBIT_TARGETS.at(targetIndex.value) ?? 0)}%.`,
            'good',
          )
        }
      } else {
        say(
          `${seen} Seu ângulo dá ${chosen.toFixed(0)}% de cara, mas o pedido era ${String(wanted)}%. Lembre: chance de cara = cos²(θ/2). ${chosen > wanted ? 'Aumente' : 'Diminua'} o ângulo.`,
          'bad',
        )
      }
    }
    pending.value = CHECK_BALLS
    spawnTimer = 0
  }

  /** Etapa 4: solta uma bolinha com o ângulo atual. */
  function fire(): void {
    const current = level.value
    if (current?.kind !== 'game' || levelDone.value || introActive() || busy.value) return
    if (ballsThisRound.value >= GAME_BALLS) return
    ballsThisRound.value++
    pending.value = 1
    spawnTimer = 0
  }

  /** Gira o ângulo do qubit quando o jogador segura ← ou →. */
  function turn(direction: TurnInput, dt: number): void {
    const kind = level.value?.kind
    if (direction === 0 || (kind !== 'qubit' && kind !== 'game')) return
    if (levelDone.value || introActive() || (kind === 'qubit' && busy.value)) return
    setTheta(theta.value + direction * TURN_RATE * dt)
  }

  /** Faz o tempo correr `dt` segundos: solta as bolinhas da fila e move as que estão caindo. */
  function advance(dt: number, input: TurnInput = 0): void {
    if (!isOpen.value || introActive()) return
    const step = Math.min(dt, 0.1)
    turn(input, step)
    if (pending.value > 0) {
      spawnTimer -= step
      if (spawnTimer <= 0) {
        launch()
        pending.value--
        spawnTimer = SPAWN_EVERY
      }
    }
    const list = flights.value
    for (const flight of list) flight.t += step
    const arrived = list.filter((flight) => flight.t >= flightSeconds(rows.value))
    if (arrived.length === 0) return
    flights.value = list.filter((flight) => !arrived.includes(flight))
    for (const flight of arrived) lands(flight)
  }

  /** Enter: avança a explicação, ou a etapa quando ela termina. */
  function proceed(): void {
    if (introActive()) {
      const pages = level.value?.intro.length ?? 0
      introPage.value = introPage.value + 1 < pages ? introPage.value + 1 : -1
      return
    }
    if (levelDone.value) {
      if (levelIndex.value + 1 < LEVELS.length) levelIndex.value++
      resetLevel()
      return
    }
    const kind = level.value?.kind
    if (kind === 'fair' || kind === 'biased') drop(phase.value === 'drop' ? 1 : 0)
    else if (kind === 'qubit') lockAndDrop()
    else fire()
  }

  /** Reabre a explicação da etapa (o jogo fica em pausa). */
  function showIntro(): void {
    if (!levelDone.value) introPage.value = 0
  }

  function clearProgress(): void {
    close()
    completed.value = []
    save([])
  }

  function setRandom(next: Random): void {
    random = next
  }

  return {
    isOpen,
    completed,
    levelIndex,
    level,
    levelDone,
    introPage,
    message,
    tone,
    tick,
    earned,
    phase,
    rows,
    counts,
    landed,
    leftPercent,
    leftMoves,
    moves,
    pending,
    flights,
    busy,
    bet,
    secretBias,
    theta,
    headsChance,
    hitChance,
    targetIndex,
    round,
    ballsThisRound,
    hits,
    target,
    done,
    open,
    close,
    select,
    drop,
    placeBet,
    answerBias,
    setTheta,
    lockAndDrop,
    fire,
    advance,
    proceed,
    showIntro,
    clearProgress,
    setRandom,
  }
})
