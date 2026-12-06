/**
 * Trava o zoom da página em todas as formas: pinça, duplo toque, Ctrl/Cmd + roda
 * do mouse, Ctrl/Cmd + "+"/"-"/"0" e o gesto de pinça do Safari no iOS, que ignora
 * o `user-scalable=no` do viewport desde o iOS 10.
 */
export function lockZoom() {
  const block = (event: Event) => {
    if (event.cancelable) event.preventDefault()
  }

  // Safari/iOS: pinça fora do viewport meta
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(type, block, { passive: false })
  }

  // Desktop e trackpad: Ctrl/Cmd + roda (zoom do navegador)
  window.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.metaKey) block(event)
    },
    { passive: false },
  )

  // Atalhos de teclado do navegador
  window.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && ['+', '-', '=', '0'].includes(event.key)) block(event)
  })

  // Pinça com dois dedos em navegadores sem gesture events
  document.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length > 1) block(event)
    },
    { passive: false },
  )

  // Duplo toque (iOS antigo)
  let lastTouchEnd = 0
  document.addEventListener(
    'touchend',
    (event) => {
      const now = Date.now()
      if (now - lastTouchEnd <= 300) block(event)
      lastTouchEnd = now
    },
    { passive: false },
  )
}
