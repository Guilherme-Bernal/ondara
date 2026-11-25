import { z } from 'zod'

/**
 * Subconjunto do formato JSON do Tiled (https://doc.mapeditor.org/en/stable/reference/json-map-format/)
 * que o jogo usa. Campos desconhecidos são ignorados, então mapas salvos pelo Tiled passam direto.
 */

const tileLayerSchema = z.object({
  type: z.literal('tilelayer'),
  name: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  data: z.array(
    z
      .number()
      .int()
      .nonnegative()
      .lt(2 ** 28),
  ),
})

const objectSchema = z.object({
  name: z.string(),
  type: z.string().default(''),
  x: z.number(),
  y: z.number(),
  /** Tamanho em pixels. Pontos têm 0 x 0. */
  width: z.number().default(0),
  height: z.number().default(0),
  /** Propriedades personalizadas do Tiled. */
  properties: z.array(z.object({ name: z.string(), value: z.unknown() })).default([]),
})

const objectLayerSchema = z.object({
  type: z.literal('objectgroup'),
  name: z.string(),
  objects: z.array(objectSchema),
})

export const tiledMapSchema = z.object({
  orientation: z.literal('orthogonal'),
  infinite: z.boolean().default(false),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  tilewidth: z.number().int().positive(),
  tileheight: z.number().int().positive(),
  tilesets: z.array(z.object({ firstgid: z.number().int().positive() })).min(1),
  layers: z.array(z.discriminatedUnion('type', [tileLayerSchema, objectLayerSchema])),
})

export type TiledMap = z.infer<typeof tiledMapSchema>
