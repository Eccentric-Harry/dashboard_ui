// Phones draw the on-screen keyboard over the page: `position: fixed; inset: 0` still means the
// whole window, so the bottom half of a modal — usually its Save button — ends up behind the
// keys. visualViewport is the part actually visible; this publishes what is covered as two CSS
// variables, and styles/modal-sheets.css pads every modal's backdrop by them.

export interface ViewportInsets {
  top: number
  bottom: number
}

/** Below this it's the browser's own toolbar sliding, not a keyboard. */
const MIN_KEYBOARD_PX = 80

/** How much of the window is covered, above and below. Pinch-zoom is the user's own doing: ignored. */
export function viewportInsets(
  windowHeight: number,
  viewport: { height: number; offsetTop: number; scale: number },
): ViewportInsets {
  if (Math.abs(viewport.scale - 1) > 0.01) return { top: 0, bottom: 0 }
  if (windowHeight - viewport.height < MIN_KEYBOARD_PX) return { top: 0, bottom: 0 }
  const top = Math.max(0, Math.round(viewport.offsetTop))
  return { top, bottom: Math.max(0, Math.round(windowHeight - viewport.height - top)) }
}

let installed = false

/** Call once at startup. Does nothing where visualViewport is missing. */
export function installKeyboardInset() {
  const viewport = window.visualViewport
  if (installed || !viewport) return
  installed = true
  const root = document.documentElement
  let last = 0

  const update = () => {
    const { top, bottom } = viewportInsets(window.innerHeight, viewport)
    root.style.setProperty('--viewport-top', `${top}px`)
    root.style.setProperty('--viewport-bottom', `${bottom}px`)
    if (bottom > last) {
      // The sheet just got shorter; keep the field being typed in on screen.
      const field = document.activeElement
      if (field instanceof HTMLElement && field.closest('[role="dialog"]')) {
        requestAnimationFrame(() => field.scrollIntoView({ block: 'nearest' }))
      }
    }
    last = bottom
  }

  viewport.addEventListener('resize', update)
  viewport.addEventListener('scroll', update)
}

/**
 * Focus a modal's first field on open, except on touch when there is already something to read:
 * editing on a phone should show the item, not a keyboard over half of it.
 */
export function focusForEdit(field: HTMLElement | null | undefined) {
  if (!window.matchMedia('(pointer: coarse)').matches) field?.focus()
}
