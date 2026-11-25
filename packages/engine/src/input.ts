import type { Vec2 } from './movement'

const LEFT = ['ArrowLeft', 'KeyA']
const RIGHT = ['ArrowRight', 'KeyD']
const UP = ['ArrowUp', 'KeyW']
const DOWN = ['ArrowDown', 'KeyS']

function anyDown(pressed: ReadonlySet<string>, codes: readonly string[]): boolean {
  return codes.some((code) => pressed.has(code))
}

/**
 * Converte as teclas pressionadas em uma direção. O eixo Y positivo aponta para
 * baixo, como no mapa. Diagonais são normalizadas para não andar mais rápido.
 */
export function directionFromKeys(pressed: ReadonlySet<string>): Vec2 {
  const x = Number(anyDown(pressed, RIGHT)) - Number(anyDown(pressed, LEFT))
  const y = Number(anyDown(pressed, DOWN)) - Number(anyDown(pressed, UP))
  if (x === 0 || y === 0) return { x, y }
  const k = Math.SQRT1_2
  return { x: x * k, y: y * k }
}

/** Acompanha o teclado em um alvo de eventos. Chame `dispose` para soltar os listeners. */
export class KeyboardInput {
  private readonly pressed = new Set<string>()
  private readonly onDown = (event: KeyboardEvent): void => {
    this.pressed.add(event.code)
  }
  private readonly onUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code)
  }
  private readonly onBlur = (): void => {
    this.pressed.clear()
  }

  constructor(private readonly target: Window = window) {
    target.addEventListener('keydown', this.onDown)
    target.addEventListener('keyup', this.onUp)
    target.addEventListener('blur', this.onBlur)
  }

  direction(): Vec2 {
    return directionFromKeys(this.pressed)
  }

  dispose(): void {
    this.target.removeEventListener('keydown', this.onDown)
    this.target.removeEventListener('keyup', this.onUp)
    this.target.removeEventListener('blur', this.onBlur)
  }
}
