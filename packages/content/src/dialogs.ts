import { z } from 'zod'

const dialogSchema = z.object({
  speaker: z.string().min(1),
  lines: z.array(z.string().min(1)).min(1),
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
