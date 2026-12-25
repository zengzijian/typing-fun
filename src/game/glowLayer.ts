import { CANVAS_WIDTH, CANVAS_HEIGHT } from './constants'

/** 泛光用的缩小倍数：缩小再放大相当于免费的模糊 */
const BLOOM_SCALE = 6

function createLayer(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')!
}

let layers: { light: CanvasRenderingContext2D; bloom: CanvasRenderingContext2D } | null = null

/** 发光物体先画到独立图层，原样叠加一遍，再缩小放大叠加一遍形成泛光 */
export function paintGlow(ctx: CanvasRenderingContext2D, draw: (light: CanvasRenderingContext2D) => void) {
  layers ??= {
    light: createLayer(CANVAS_WIDTH, CANVAS_HEIGHT),
    bloom: createLayer(Math.ceil(CANVAS_WIDTH / BLOOM_SCALE), Math.ceil(CANVAS_HEIGHT / BLOOM_SCALE)),
  }
  const { light, bloom } = layers
  light.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
  draw(light)

  bloom.clearRect(0, 0, bloom.canvas.width, bloom.canvas.height)
  bloom.drawImage(light.canvas, 0, 0, bloom.canvas.width, bloom.canvas.height)

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.drawImage(light.canvas, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
  ctx.globalAlpha = 0.9
  ctx.drawImage(bloom.canvas, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
  ctx.restore()
}
