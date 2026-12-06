import { useEffect, useRef } from 'react'

interface Ember {
  x: number
  y: number
  radius: number
  speed: number
  drift: number
  alpha: number
  hue: number
  wobble: number
}

type Quality = 'low' | 'mid' | 'high'

/**
 * Mede o aparelho pelo que o navegador expõe: número de núcleos, memória
 * aproximada e DPR. Em aparelho modesto menos brasas, menos pixels e metade dos
 * quadros; em desktop nada muda.
 */
function detectQuality(): Quality {
  if (typeof navigator === 'undefined') return 'high'
  const { hardwareConcurrency = 8, deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number }
  const dpr = window.devicePixelRatio || 1
  if (hardwareConcurrency <= 4 || deviceMemory <= 2) return 'low'
  if (hardwareConcurrency <= 6 || deviceMemory <= 4 || dpr > 3) return 'mid'
  return 'high'
}

interface EmberParticlesProps {
  /** Quantidade de partículas (o padrão leve é 24). */
  count?: number
  className?: string
  /** Cobre a viewport inteira e continua visível durante a rolagem. */
  fixed?: boolean
}

/**
 * Brasas subindo suavemente, desenhadas em <canvas> puro.
 * Fica sempre atrás do conteúdo e sem captura de cliques.
 */
export default function EmberParticles({ count = 24, className = '', fixed = false }: EmberParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const quality = detectQuality()
    const emberCount = quality === 'low' ? Math.min(count, 12) : quality === 'mid' ? Math.min(count, 22) : count
    const maxDpr = quality === 'low' ? 1 : quality === 'mid' ? 1.5 : 1.75
    let width = 0
    let height = 0
    let frame = 0
    let frameCount = 0
    let resizeFrame = 0
    let embers: Ember[] = []

    const createEmber = (areaWidth: number, areaHeight: number, initial = false): Ember => ({
      x: Math.random() * areaWidth,
      y: initial ? Math.random() * areaHeight : areaHeight + Math.random() * 40,
      radius: 1.2 + Math.random() * 2.1,
      speed: 0.16 + Math.random() * 0.5,
      drift: (Math.random() - 0.5) * 0.22,
      alpha: 0.44 + Math.random() * 0.34,
      hue: 24 + Math.random() * 20,
      wobble: Math.random() * Math.PI * 2,
    })

    const draw = () => {
      ctx.clearRect(0, 0, width, height)
      ctx.globalCompositeOperation = 'lighter'

      for (const ember of embers) {
        const radius = ember.radius * 3.8
        const gradient = ctx.createRadialGradient(ember.x, ember.y, 0, ember.x, ember.y, radius)
        gradient.addColorStop(0, `hsla(${ember.hue}, 100%, 82%, ${ember.alpha})`)
        gradient.addColorStop(0.35, `hsla(${ember.hue}, 100%, 64%, ${ember.alpha * 0.55})`)
        gradient.addColorStop(1, `hsla(${ember.hue}, 100%, 52%, 0)`)
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.arc(ember.x, ember.y, radius, 0, Math.PI * 2)
        ctx.fill()

        // Núcleo quente: é o que faz a brasa aparecer de verdade no fundo escuro.
        ctx.fillStyle = `hsla(${ember.hue + 8}, 100%, 93%, ${ember.alpha * 0.85})`
        ctx.beginPath()
        ctx.arc(ember.x, ember.y, ember.radius * 0.62, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.globalCompositeOperation = 'source-over'
    }

    const tick = () => {
      for (const ember of embers) {
        ember.y -= ember.speed
        ember.wobble += 0.02
        ember.x += ember.drift + Math.sin(ember.wobble) * 0.22
        if (ember.y < -12) Object.assign(ember, createEmber(width, height))
      }
      // Em aparelho fraco o movimento continua, mas o canvas só repinta a cada 2 quadros.
      frameCount += 1
      if (quality !== 'low' || frameCount % 2 === 0) draw()
      frame = window.requestAnimationFrame(tick)
    }

    /**
     * Redimensiona sem recriar as brasas: só reescala as posições. No celular a
     * barra do navegador recolhe durante a rolagem e dispara resize, então
     * recriar tudo aqui fazia as partículas "pularem".
     */
    const resize = () => {
      const nextWidth = canvas.clientWidth
      const nextHeight = canvas.clientHeight
      if (nextWidth === 0 || nextHeight === 0) return

      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr)
      canvas.width = Math.floor(nextWidth * dpr)
      canvas.height = Math.floor(nextHeight * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      if (embers.length === 0 || width === 0 || height === 0) {
        embers = Array.from({ length: emberCount }, () => createEmber(nextWidth, nextHeight, true))
      } else {
        const scaleX = nextWidth / width
        const scaleY = nextHeight / height
        for (const ember of embers) {
          ember.x = Math.min(ember.x * scaleX, nextWidth + 20)
          ember.y = Math.min(ember.y * scaleY, nextHeight + 40)
        }
      }

      width = nextWidth
      height = nextHeight
      if (reduceMotion) draw()
    }

    const onResize = () => {
      if (resizeFrame) return
      resizeFrame = window.requestAnimationFrame(() => {
        resizeFrame = 0
        resize()
      })
    }

    const onVisibility = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(frame)
        frame = 0
      } else if (!reduceMotion && frame === 0) {
        frame = window.requestAnimationFrame(tick)
      }
    }

    resize()
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    document.addEventListener('visibilitychange', onVisibility)

    if (!reduceMotion) frame = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(frame)
      window.cancelAnimationFrame(resizeFrame)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [count])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none inset-0 h-full w-full ${fixed ? 'fixed' : 'absolute'} ${className}`}
    />
  )
}
