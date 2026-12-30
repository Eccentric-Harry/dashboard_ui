/** Just enough to drive a real screen in happy-dom: mount, click, type, wait. */
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

let root: Root | null = null
let host: HTMLElement | null = null

export async function mount(ui: ReactElement): Promise<HTMLElement> {
  unmount()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root!.render(ui))
  return host
}

export function unmount() {
  if (root) act(() => root!.unmount())
  host?.remove()
  root = host = null
}

/** Re-runs `check` until it stops throwing — portals and store loads settle over a few ticks. */
export async function waitFor<T>(check: () => T, timeoutMs = 2000): Promise<T> {
  const deadline = performance.now() + timeoutMs
  for (;;) {
    try {
      return check()
    } catch (error) {
      if (performance.now() > deadline) throw error
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }
  }
}

export function find<T extends HTMLElement = HTMLElement>(selector: string, within: ParentNode = document): T {
  const el = within.querySelector<T>(selector)
  if (!el) throw new Error(`Nothing matches ${selector}`)
  return el
}

/** A button by its accessible name or its text. */
export function button(name: string | RegExp, within: ParentNode = document): HTMLButtonElement {
  const matches = (text: string) => (typeof name === 'string' ? text === name : name.test(text))
  const el = [...within.querySelectorAll('button')].find(
    (b) => matches(b.getAttribute('aria-label') ?? '') || matches((b.textContent ?? '').trim()),
  )
  if (!el) throw new Error(`No button named ${name}`)
  return el
}

export async function click(el: HTMLElement) {
  await act(async () => el.click())
}

export async function type(el: HTMLInputElement, value: string) {
  await act(async () => {
    // React tracks the value property; go through the prototype setter so it sees the change.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

export async function submit(form: HTMLFormElement) {
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}
