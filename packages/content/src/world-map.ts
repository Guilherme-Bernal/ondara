import { z } from 'zod'

import { tiledMapSchema } from './tiled'

export interface Point {
  readonly x: number
  readonly y: number
}

/** Um NPC colocado no mapa. A posição é em tiles. */
export interface NpcSpawn extends Point {
  readonly name: string
  /** Id do diálogo que o NPC fala (ver `parseDialogs`). */
  readonly dialog: string
  /** Aparência do NPC, quando não for a padrão. */
  readonly sprite?: string
}

/** Algo que o herói pode examinar (placa, estante, cama...). A posição é em tiles. */
export interface Readable extends Point {
  readonly name: string
  /** Id do diálogo mostrado ao examinar. */
  readonly dialog: string
}

/** Uma zona que leva a outro mapa quando o herói entra nela. Medidas em tiles. */
export interface Trigger extends Point {
  readonly name: string
  readonly width: number
  readonly height: number
  /** Id do mapa de destino. */
  readonly target: string
  /** Nome do ponto de chegada no mapa de destino. */
  readonly spawn: string
}

/** Um mapa pronto para o jogo, já validado e sem detalhes do Tiled. */
export interface WorldMap {
  readonly width: number
  readonly height: number
  /** Tiles em ordem de linha, de cima para baixo. Os valores são ids de tile (0, 1, 2...). */
  readonly tiles: readonly number[]
  /** Pontos de chegada, por nome. Sempre existe o ponto "default". */
  readonly spawns: ReadonlyMap<string, Point>
  /** Atalho para o ponto "default". */
  readonly spawn: Point
  readonly npcs: readonly NpcSpawn[]
  readonly readables: readonly Readable[]
  readonly triggers: readonly Trigger[]
}

export class MapError extends Error {
  override readonly name = 'MapError'
}

const GROUND_LAYER = 'ground'
const OBJECT_LAYER = 'objects'
const DEFAULT_SPAWN = 'default'

interface RawObject {
  readonly name: string
  readonly properties: readonly { readonly name: string; readonly value: unknown }[]
}

function textProperty(object: RawObject, name: string): string | undefined {
  const value = object.properties.find((property) => property.name === name)?.value
  return typeof value === 'string' && value !== '' ? value : undefined
}

function requiredText(object: RawObject, kind: string, name: string): string {
  const value = textProperty(object, name)
  if (value === undefined) {
    throw new MapError(`O ${kind} "${object.name}" precisa da propriedade de texto "${name}".`)
  }
  return value
}

/** Valida um JSON exportado pelo Tiled e converte para `WorldMap`. Lança `MapError` se algo estiver errado. */
export function parseTiledMap(input: unknown): WorldMap {
  const result = tiledMapSchema.safeParse(input)
  if (!result.success) throw new MapError(`Mapa inválido:\n${z.prettifyError(result.error)}`)
  const map = result.data

  const ground = map.layers.find(
    (layer) => layer.type === 'tilelayer' && layer.name === GROUND_LAYER,
  )
  if (ground?.type !== 'tilelayer') throw new MapError(`Falta a camada de tiles "${GROUND_LAYER}".`)
  if (ground.width !== map.width || ground.height !== map.height) {
    throw new MapError('A camada "ground" tem tamanho diferente do mapa.')
  }
  if (ground.data.length !== map.width * map.height) {
    throw new MapError(`A camada "ground" deveria ter ${String(map.width * map.height)} tiles.`)
  }

  const firstGid = Math.min(...map.tilesets.map((tileset) => tileset.firstgid))
  const tiles = ground.data.map((gid, index) => {
    if (gid < firstGid) {
      throw new MapError(
        `Tile vazio na posição ${String(index % map.width)},${String(Math.floor(index / map.width))}.`,
      )
    }
    return gid - firstGid
  })

  const layer = map.layers.find((l) => l.type === 'objectgroup' && l.name === OBJECT_LAYER)
  const objects = layer?.type === 'objectgroup' ? layer.objects : []
  const toTiles = (o: { x: number; y: number }): Point => ({
    x: o.x / map.tilewidth,
    y: o.y / map.tileheight,
  })

  const spawns = new Map<string, Point>(
    objects.filter((o) => o.type === 'spawn').map((o) => [o.name, toTiles(o)]),
  )
  const spawn = spawns.get(DEFAULT_SPAWN)
  if (!spawn) {
    throw new MapError(
      `Falta o ponto de chegada "${DEFAULT_SPAWN}" (objeto de tipo "spawn") na camada "${OBJECT_LAYER}".`,
    )
  }

  const npcs = objects
    .filter((o) => o.type === 'npc')
    .map((o): NpcSpawn => {
      const sprite = textProperty(o, 'sprite')
      return {
        ...toTiles(o),
        name: o.name,
        dialog: requiredText(o, 'NPC', 'dialog'),
        ...(sprite !== undefined && { sprite }),
      }
    })

  const readables = objects
    .filter((o) => o.type === 'readable')
    .map((o): Readable => ({
      ...toTiles(o),
      name: o.name,
      dialog: requiredText(o, 'objeto', 'dialog'),
    }))

  const triggers = objects
    .filter((o) => o.type === 'trigger')
    .map((o): Trigger => ({
      ...toTiles(o),
      name: o.name,
      width: o.width / map.tilewidth,
      height: o.height / map.tileheight,
      target: requiredText(o, 'gatilho', 'target'),
      spawn: requiredText(o, 'gatilho', 'spawn'),
    }))

  return { width: map.width, height: map.height, tiles, spawns, spawn, npcs, readables, triggers }
}

/** Garante que todo gatilho leva a um mapa que existe, em um ponto de chegada que existe. */
export function assertTriggerTargets(maps: ReadonlyMap<string, WorldMap>): void {
  for (const [mapId, map] of maps) {
    for (const trigger of map.triggers) {
      const target = maps.get(trigger.target)
      if (!target) {
        throw new MapError(
          `O gatilho "${trigger.name}" do mapa "${mapId}" leva ao mapa "${trigger.target}", que não existe.`,
        )
      }
      if (!target.spawns.has(trigger.spawn)) {
        throw new MapError(
          `O gatilho "${trigger.name}" do mapa "${mapId}" leva ao ponto "${trigger.spawn}", que não existe no mapa "${trigger.target}".`,
        )
      }
    }
  }
}
