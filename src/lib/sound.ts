let audioContext: AudioContext | null = null

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!audioContext) audioContext = new Ctor()
  if (audioContext.state === 'suspended') void audioContext.resume()
  return audioContext
}

/** Bipe duplo curto, usado quando um novo pedido chega no painel. */
export function playNewOrderChime() {
  const ctx = getContext()
  if (!ctx) return
  const now = ctx.currentTime
  const notes = [880, 1320]

  notes.forEach((freq, index) => {
    const start = now + index * 0.18
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start)
    osc.stop(start + 0.24)
  })
}

/** Alerta de três notas quando um cliente entra na fila de atendimento humano. */
export function playSupportChime() {
  const ctx = getContext()
  if (!ctx) return
  const now = ctx.currentTime
  const notes = [660, 880, 1180]

  notes.forEach((freq, index) => {
    const start = now + index * 0.14
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start)
    osc.stop(start + 0.22)
  })
}

/** Precisa ser chamado a partir de um gesto do usuário para liberar o áudio no mobile. */
export function unlockAudio() {
  getContext()
}
