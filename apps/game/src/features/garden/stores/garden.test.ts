import { createRng } from '@ondara/quantum'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { useJournalStore } from '../../journal/stores/journal'
import { useWalletStore } from '../../wallet/stores/wallet'
import { CUSTOMERS, LEVELS, MAX_PICK, PAIRS_PER_ROW, TIME_LIMIT } from '../levels'
import { useGardenStore } from './garden'

const DT = 1 / 60

type Store = ReturnType<typeof useGardenStore>

function skipIntro(garden: Store): void {
  while (garden.introPage >= 0) garden.proceed()
}

function openLevel(index: number, seed = 1): Store {
  const garden = useGardenStore()
  garden.setRandom(createRng(seed))
  garden.completed = LEVELS.slice(0, index).map((level) => level.id)
  garden.open()
  skipIntro(garden)
  return garden
}

/** Joga a etapa 3 ou 4 escolhendo `picks` tomates por leva, até acabar ou o tempo estourar. */
function farm(garden: Store, picks: number, seconds = 200): void {
  while (garden.picks < picks) garden.move('up')
  while (garden.picks > picks) garden.move('down')
  for (let i = 0; i < seconds * 60 && garden.playing; i++) {
    if (!garden.batch) garden.harvest()
    garden.advance(DT)
  }
}

describe('horta da Dona Fase (store)', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('a explicação para o tempo até ser lida e pode ser reaberta', () => {
    const garden = useGardenStore()
    garden.setRandom(createRng(2))
    garden.completed = ['colheita', 'gemeos']
    garden.open()
    expect(garden.introPage).toBe(0)
    for (let i = 0; i < 120; i++) garden.advance(DT)
    expect(garden.timeLeft).toBe(TIME_LIMIT)
    skipIntro(garden)
    garden.advance(1)
    expect(garden.timeLeft).toBeLessThan(TIME_LIMIT)
    garden.showIntro()
    expect(garden.introPage).toBe(0)
  })

  describe('etapa 1: olhar fixa o tomate', () => {
    it('colher sem olhar, ou do canteiro B, é recusado com explicação', () => {
      const garden = openLevel(0)
      garden.pick()
      expect(garden.harvested).toBe(0)
      expect(garden.tone).toBe('bad')
      const spot = garden.spots.at(0)
      if (spot) spot.bed = 1
      garden.pick()
      expect(garden.harvested).toBe(0)
      expect(garden.message).toContain('canteiro B')
    })

    it('olhar de novo nunca muda o canteiro do tomate', () => {
      const garden = openLevel(0, 4)
      garden.look()
      const first = garden.spots.at(0)?.bed
      expect(first === 0 || first === 1).toBe(true)
      for (let i = 0; i < 10; i++) garden.look()
      expect(garden.spots.at(0)?.bed).toBe(first)
      expect(garden.rechecks).toBe(10)
    })

    it('o último tomate só vem depois de conferir que olhar de novo não muda', () => {
      const garden = openLevel(0)
      garden.harvested = 2
      const spot = garden.spots.at(0)
      if (spot) spot.bed = 0
      garden.pick()
      expect(garden.levelDone).toBe(false)
      expect(garden.message).toContain('olhe de novo')
      garden.look()
      garden.pick()
      expect(garden.levelDone).toBe(true)
    })

    it('em qualquer sorteio dá para vencer, e apertar só Enter nunca vence', () => {
      for (let seed = 1; seed <= 15; seed++) {
        setActivePinia(createPinia())
        const garden = openLevel(0, seed)
        for (let step = 0; step < 400 && !garden.levelDone; step++) {
          garden.look()
          garden.pick()
          garden.cursor = (garden.cursor + 1) % 6
        }
        expect(garden.levelDone, `semente ${String(seed)}`).toBe(true)
      }
      setActivePinia(createPinia())
      const mashing = openLevel(0, 3)
      for (let i = 0; i < 500; i++) mashing.proceed()
      expect(mashing.levelDone).toBe(false)
    })

    it('se nenhum tomate do canteiro A pode mais aparecer, o vento embaralha a horta', () => {
      const garden = openLevel(0)
      garden.spots.forEach((spot) => {
        spot.bed = 1
      })
      garden.look()
      expect(garden.spots.every((spot) => spot.bed === undefined)).toBe(true)
      expect(garden.message).toContain('vento')
    })
  })

  describe('etapa 2: tomates gêmeos', () => {
    function lookRow(garden: Store, row: number, count: number): void {
      for (let col = 0; col < count; col++) {
        while (garden.pairRow < row) garden.move('down')
        while (garden.pairRow > row) garden.move('up')
        while (garden.pairCol < col) garden.move('right')
        while (garden.pairCol > col) garden.move('left')
        garden.lookPair()
      }
    }

    it('só dá para responder depois de olhar pares das duas fileiras', () => {
      const garden = openLevel(1)
      garden.answerTwin(0)
      expect(garden.levelDone).toBe(false)
      lookRow(garden, 0, 5)
      expect(garden.canAnswer).toBe(false)
      lookRow(garden, 1, 5)
      expect(garden.canAnswer).toBe(true)
    })

    it('quem compara quantos pares combinam descobre a fileira gêmea em qualquer sorteio', () => {
      for (let seed = 1; seed <= 20; seed++) {
        setActivePinia(createPinia())
        const garden = openLevel(1, seed)
        lookRow(garden, 0, 5)
        lookRow(garden, 1, 5)
        const topAll = garden.sameInRow(0) === garden.lookedInRow(0)
        const bottomAll = garden.sameInRow(1) === garden.lookedInRow(1)
        garden.answerTwin(topAll && !bottomAll ? 0 : 1)
        // Raramente as duas fileiras combinam em tudo: então olhar mais pares resolve.
        for (let tries = 0; tries < 4 && !garden.levelDone; tries++) {
          lookRow(garden, 0, PAIRS_PER_ROW)
          lookRow(garden, 1, PAIRS_PER_ROW)
          const top = garden.sameInRow(0) === garden.lookedInRow(0)
          garden.answerTwin(top ? 0 : 1)
        }
        expect(garden.levelDone, `semente ${String(seed)}`).toBe(true)
      }
    })

    it('errar pede mais pares e mostra a contagem', () => {
      const garden = openLevel(1, 2)
      lookRow(garden, 0, 5)
      lookRow(garden, 1, 5)
      const wrong = garden.rows.at(0)?.kind === 'gemea' ? 1 : 0
      garden.answerTwin(wrong)
      expect(garden.levelDone).toBe(false)
      expect(garden.tone).toBe('bad')
      expect(garden.needLooked).toBe(7)
      expect(garden.canAnswer).toBe(false)
    })

    it('a fileira gêmea sempre combina e entrega a carta do emaranhamento', () => {
      const garden = openLevel(1, 6)
      const journal = useJournalStore()
      lookRow(garden, 0, PAIRS_PER_ROW)
      lookRow(garden, 1, PAIRS_PER_ROW)
      const twin = garden.rows.findIndex((row) => row.kind === 'gemea')
      expect(garden.sameInRow(twin)).toBe(PAIRS_PER_ROW)
      garden.answerTwin(twin === 0 ? 0 : 1)
      expect(garden.levelDone).toBe(true)
      expect(journal.has('emaranhamento')).toBe(true)
    })
  })

  describe('etapa 3: no ponto', () => {
    it('quem escolhe 5 tomates por leva conclui a etapa em qualquer sorteio', () => {
      for (let seed = 1; seed <= 12; seed++) {
        setActivePinia(createPinia())
        const garden = openLevel(2, seed)
        // Se o tempo estourar numa tentativa (raro), tentar de novo deve funcionar.
        for (let attempt = 0; attempt < 3 && !garden.levelDone; attempt++) {
          if (garden.failed) garden.proceed()
          farm(garden, 5)
        }
        expect(garden.levelDone, `semente ${String(seed)}`).toBe(true)
      }
    })

    it('colher só 3 por leva falha com frequência (a escolha importa)', () => {
      let wins3 = 0
      let wins5 = 0
      for (let seed = 1; seed <= 20; seed++) {
        for (const picks of [3, 5]) {
          setActivePinia(createPinia())
          const garden = openLevel(2, seed)
          farm(garden, picks)
          if (garden.levelDone) {
            if (picks === 3) wins3++
            else wins5++
          }
        }
      }
      expect(wins5).toBeGreaterThan(wins3)
      expect(wins5).toBeGreaterThanOrEqual(18)
      expect(wins3).toBeLessThan(18)
    })

    it('sem fazer nada o tempo acaba, e dá para tentar de novo', () => {
      const garden = openLevel(2, 4)
      for (let i = 0; i < 60 * 40; i++) garden.advance(DT)
      expect(garden.failed).toBe(true)
      expect(garden.levelDone).toBe(false)
      garden.proceed()
      expect(garden.failed).toBe(false)
      expect(garden.timeLeft).toBe(TIME_LIMIT)
      expect(garden.introPage).toBe(-1)
    })

    it('o número de tomates fica entre 3 e 6 e não muda no meio da colheita', () => {
      const garden = openLevel(2)
      for (let i = 0; i < 10; i++) garden.move('up')
      expect(garden.picks).toBe(MAX_PICK)
      garden.harvest()
      garden.move('down')
      expect(garden.picks).toBe(MAX_PICK)
    })
  })

  describe('etapa 4: a barraca', () => {
    it('os cinco clientes sempre terminam (atendidos ou não) e a etapa fecha o ciclo', () => {
      const garden = openLevel(3, 5)
      const wallet = useWalletStore()
      const journal = useJournalStore()
      farm(garden, 5)
      expect(garden.levelDone).toBe(true)
      expect(garden.served + garden.left).toBe(CUSTOMERS)
      expect(wallet.quantas).toBe(4 + garden.paid)
      expect(journal.has('molho-da-dona-fase')).toBe(true)
    })

    it('mesmo sem fazer nada a barraca termina, sem travar', () => {
      const garden = openLevel(3, 5)
      for (let i = 0; i < 60 * 31 * CUSTOMERS && garden.playing; i++) garden.advance(DT)
      expect(garden.levelDone).toBe(true)
      expect(garden.left).toBe(CUSTOMERS)
      expect(garden.paid).toBe(0)
    })

    it('quem atende rápido ganha bônus', () => {
      const garden = openLevel(3, 9)
      farm(garden, 5)
      expect(garden.paid).toBeGreaterThan(garden.served)
    })

    it('repetir a barraca paga de novo, e a recompensa da etapa só uma vez', () => {
      const garden = openLevel(3, 7)
      const wallet = useWalletStore()
      farm(garden, 5)
      const first = wallet.quantas
      garden.proceed()
      skipIntro(garden)
      farm(garden, 5)
      expect(wallet.quantas).toBeGreaterThan(first)
      expect(wallet.quantas - first).toBe(garden.paid)
    })
  })

  it('limpar o progresso fecha e zera', () => {
    const garden = useGardenStore()
    garden.open()
    garden.completed = ['colheita']
    garden.clearProgress()
    expect(garden.isOpen).toBe(false)
    expect(garden.completed).toEqual([])
  })
})
