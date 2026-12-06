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

interface EmberParticlesProps {
  /** Quantidade de partículas (o padrão leve é 22). */
  count?: number
  className?: string
}

/**
 * Brasas subindo suavemente, desenhadas em <canvas> puro.
 * Fica sempre atrás do conteúdo e sem captura de cliques.
 */
export default function EmberParticles({ count = 22, className = '' }: EmberParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = 0
    let height = 0
    let frame = 0
    let embers: Ember[] = []

    const createEmber = (initial = false): Ember => ({
      x: Math.random() * width,
      y: initial ? Math.random() * height : height + Math.random() * 40,
      radius: 0.8 + Math.random() * 1.6,
      speed: 0.18 + Math.random() * 0.45,
      drift: (Math.random() - 0.5) * 0.22,
      alpha: 0.18 + Math.random() * 0.45,
      hue: 22 + Math.random() * 22,
      wobble: Math.random() * Math.PI * 2,
    })

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      embers = Array.from({ length: count }, () => createEmber(true))
    }

    const draw = () => {
      ctx.clearRect(0, 0, width, height)
      for (const ember of embers) {
        const gradient = ctx.createRadialGradient(
          ember.x,
          ember.y,
          0,
          ember.x,
          ember.y,
          ember.radius * 4,
        )
        gradient.addColorStop(0, `hsla(${ember.hue}, 100%, 62%, ${ember.alpha})`)
        gradient.addColorStop(1, `hsla(${ember.hue}, 100%, 50%, 0)`)
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.arc(ember.x, ember.y, ember.radius * 4, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const tick = () => {
      for (const ember of embers) {
        ember.y -= ember.speed
        ember.wobble += 0.02
        ember.x += ember.drift + Math.sin(ember.wobble) * 0.22
        if (ember.y < -12) Object.assign(ember, createEmber())
      }
      draw()
      frame = window.requestAnimationFrame(tick)
    }

    resize()
    window.addEventListener('resize', resize)

    if (reduceMotion) {
      draw()
    } else {
      frame = window.requestAnimationFrame(tick)
    }

    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [count])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      style={{ zIndex: 0 }}
    />
  )
}
