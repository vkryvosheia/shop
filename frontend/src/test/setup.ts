// Runs before every test file: adds DOM matchers such as toBeInTheDocument().
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no layout, so it doesn't implement scrolling.
Element.prototype.scrollIntoView = vi.fn()
window.scrollTo = vi.fn()
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// jsdom knows <dialog> but not how to open it. This is the part of the
// browser's behaviour that the app relies on.
const openers = new WeakMap<HTMLDialogElement, Element | null>()
HTMLDialogElement.prototype.showModal = function () {
  openers.set(this, document.activeElement)
  this.setAttribute('open', '')
  this.querySelector<HTMLElement>('button, input, select, a')?.focus()
}
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute('open')
  const opener = openers.get(this)
  if (opener instanceof HTMLElement) {
    opener.focus()
  }
  setTimeout(() => this.dispatchEvent(new Event('close')))
}

afterEach(() => {
  cleanup()
})
