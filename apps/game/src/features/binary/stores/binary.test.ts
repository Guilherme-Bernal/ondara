import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { QUESTIONS } from '../questions'
import { MAX_BLUR, useBinaryStore } from './binary'

type Binary = ReturnType<typeof useBinaryStore>
const currentId = (binary: Binary): string | undefined => binary.question?.id
const correct = (binary: Binary): boolean | undefined => binary.feedback?.correct

function solveAll(binary: Binary): void {
  while (binary.question) {
    binary.answer(binary.question.answer)
    binary.next()
  }
}

describe('useBinaryStore', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('começa fechado, no começo e com o mapa bem embaçado', () => {
    const binary = useBinaryStore()
    expect(binary.isOpen).toBe(false)
    expect(binary.question?.id).toBe(QUESTIONS[0]?.id)
    expect(binary.blur).toBe(MAX_BLUR)
    expect(binary.done).toBe(false)
  })

  it('acertar limpa o mapa e avança; errar repete a mesma pergunta', () => {
    const binary = useBinaryStore()
    const first = binary.question
    if (!first) throw new Error('sem pergunta')
    binary.answer((first.answer + 1) % first.options.length)
    expect(correct(binary)).toBe(false)
    binary.next()
    expect(currentId(binary)).toBe(first.id)
    expect(binary.blur).toBe(MAX_BLUR)
    binary.answer(first.answer)
    expect(correct(binary)).toBe(true)
    binary.next()
    expect(currentId(binary)).not.toBe(first.id)
    expect(binary.blur).toBeLessThan(MAX_BLUR)
  })

  it('não aceita outra resposta antes de seguir em frente', () => {
    const binary = useBinaryStore()
    const first = binary.question
    if (!first) throw new Error('sem pergunta')
    binary.answer(first.answer)
    binary.answer((first.answer + 1) % first.options.length)
    expect(correct(binary)).toBe(true)
    expect(binary.solved).toHaveLength(1)
  })

  it('acertando tudo o mapa fica nítido', () => {
    const binary = useBinaryStore()
    solveAll(binary)
    expect(binary.done).toBe(true)
    expect(binary.blur).toBe(0)
  })

  it('guarda o progresso e um jogo novo apaga', () => {
    const binary = useBinaryStore()
    const first = binary.question
    if (!first) throw new Error('sem pergunta')
    binary.answer(first.answer)
    setActivePinia(createPinia())
    expect(useBinaryStore().solved).toEqual([first.id])
    useBinaryStore().clearProgress()
    setActivePinia(createPinia())
    expect(useBinaryStore().solved).toEqual([])
  })
})
