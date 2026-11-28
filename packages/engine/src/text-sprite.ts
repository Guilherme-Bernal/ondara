import * as THREE from 'three'

export interface TextStyle {
  readonly color: string
  /** Tamanho da fonte em px dentro da textura. */
  readonly size?: number
  readonly width?: number
  readonly height?: number
}

/** Textura com um texto centralizado, desenhada num canvas. */
export function textTexture(text: string, style: TextStyle): THREE.CanvasTexture {
  const width = style.width ?? 192
  const height = style.height ?? 96
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context) {
    context.font = `bold ${String(style.size ?? 44)}px monospace`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillStyle = style.color
    context.fillText(text, width / 2, height / 2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** Sprite de texto que sempre encara a câmera. `scale` é o tamanho em unidades da cena. */
export function textSprite(text: string, style: TextStyle, scale: number): THREE.Sprite {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textTexture(text, style),
      transparent: true,
      depthTest: false,
    }),
  )
  const ratio = (style.width ?? 192) / (style.height ?? 96)
  sprite.scale.set(scale * ratio, scale, 1)
  sprite.renderOrder = 10
  return sprite
}

/** Troca o texto (e a cor) de um sprite criado por `textSprite`, liberando a textura anterior. */
export function setSpriteText(sprite: THREE.Sprite, text: string, style: TextStyle): void {
  sprite.material.map?.dispose()
  sprite.material.map = textTexture(text, style)
  sprite.material.needsUpdate = true
}

/** Libera geometrias, materiais e texturas de tudo que está sob `root`. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
      const mesh = object as THREE.Mesh | THREE.Line
      mesh.geometry.dispose()
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const material of materials) material.dispose()
    } else if (object instanceof THREE.Sprite) {
      object.material.map?.dispose()
      object.material.dispose()
    }
  })
}
