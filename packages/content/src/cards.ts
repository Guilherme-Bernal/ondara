import { z } from 'zod'

const cardSchema = z.object({
  name: z.string().min(1),
  /** Histórico = pessoa ou fato real. Ficção = criado para o jogo. */
  kind: z.enum(['historical', 'fiction']),
  rarity: z.enum(['common', 'rare', 'legendary']),
  /** Anos de vida ou período, quando fizer sentido (ex.: "1887–1961"). */
  lifespan: z.string().optional(),
  tagline: z.string().min(1),
  /** Texto do verso da carta. */
  text: z.string().min(1),
})

export type Card = z.infer<typeof cardSchema>

export class CardError extends Error {
  override readonly name = 'CardError'
}

/** Valida o arquivo de cartas (id -> carta) e o devolve como Map. */
export function parseCards(input: unknown): ReadonlyMap<string, Card> {
  const result = z.record(z.string(), cardSchema).safeParse(input)
  if (!result.success) throw new CardError(`Cartas inválidas:\n${z.prettifyError(result.error)}`)
  return new Map(Object.entries(result.data))
}
