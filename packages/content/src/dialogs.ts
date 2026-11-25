import { z } from 'zod'

const dialogSchema = z.object({
  speaker: z.string().min(1),
  lines: z.array(z.string().min(1)).min(1),
  /** Rodapé para NPCs comuns, tela cheia para personagens importantes. */
  style: z.enum(['footer', 'fullscreen']).default('footer'),
  /** Carta que o jogador ganha ao terminar a conversa. */
  grantsCard: z.string().optional(),
  /** Minijogo aberto quando a conversa termina. */
  opens: z.enum(['lab', 'binary', 'coin', 'fishing', 'garden', 'market', 'chapter-end']).optional(),
  /** Outro diálogo usado no lugar deste quando a condição é cumprida. */
  variant: z
    .object({
      when: z.enum([
        'lab-done',
        'ready',
        'schrodinger-met',
        'shannon-met',
        'bit-met',
        'coin-done',
        'mare-met',
        'fishing-done',
        'fase-met',
        'garden-done',
        'erdos-met',
        'backus-met',
        'map-done',
      ]),
      use: z.string(),
    })
    .optional(),
})

const dialogsSchema = z.record(z.string(), dialogSchema)

export type Dialog = z.infer<typeof dialogSchema>

export class DialogError extends Error {
  override readonly name = 'DialogError'
}

/** Valida um arquivo de diálogos (id -> { speaker, lines }) e o devolve como Map. */
export function parseDialogs(input: unknown): ReadonlyMap<string, Dialog> {
  const result = dialogsSchema.safeParse(input)
  if (!result.success)
    throw new DialogError(`Diálogos inválidos:\n${z.prettifyError(result.error)}`)
  return new Map(Object.entries(result.data))
}

/** Garante que todo `grantsCard` aponta para uma carta que existe. */
export function assertCardsExist(
  dialogs: ReadonlyMap<string, Dialog>,
  cards: ReadonlyMap<string, unknown>,
): void {
  for (const [id, dialog] of dialogs) {
    if (dialog.grantsCard !== undefined && !cards.has(dialog.grantsCard)) {
      throw new DialogError(`O diálogo "${id}" dá a carta "${dialog.grantsCard}", que não existe.`)
    }
  }
}
