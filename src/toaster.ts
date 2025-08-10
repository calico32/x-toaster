const enum Element {
  Toaster = 'x-toaster',
  Toast = 'x-toast',
}

const enum Attribute {
  Template = 'x-toast-template',
  Title = 'x-title',
  Message = 'x-message',
  Close = 'x-close',
}

const enum State {
  Visible = 'visible',
}

const defaultDuration = 5000
const defaultToasterTarget = 'body'
const defaultTemplateSelector = `template[${Attribute.Template}]`
const defaultTitleSelector = `[${Attribute.Title}]`
const defaultMessageSelector = `[${Attribute.Message}]`
const defaultCloseButtonSelector = `[${Attribute.Close}]`
const defaultRemoveDelay = 0
const defaultGap = 12
const defaultMaxToasts = 5

/**
 * ToasterOptions contains the configuration options for the toaster in
 * {@link init()}.
 */
export interface ToasterOptions {
  toasterTarget: string
  templateSelector: string
  removeDelay: number
  reverse: boolean
  gap: number
  maxToasts: number
}

/**
 * ToastOptions contains the configuration options for a toast in
 * {@link show()}/{@link Toaster.show()}.
 */
export interface ToastOptions {
  message: string
  title?: string
  duration?: number // in milliseconds
  class?: string
  template?: HTMLTemplateElement
}

/**
 * A Toaster manages and displays toast notifications.
 */
export interface Toaster extends HTMLElement {
  /**
   * show displays a toast. See {@link show()} for details.
   */
  show(message: string): Toast | null
  show(options: ToastOptions): Toast | null
}

/**
 * A Toast represents a single toast notification.
 */
export interface Toast extends HTMLElement {
  /**
   * hide hides the toast.
   */
  hide(): void
  /**
   * extend extends the visibility duration of the toast. The toast will be
   * hidden `ms` milliseconds from now.
   *
   * If `ms === -1`, the toast will not be automatically hidden. It can only be
   * closed programatically via {@link Toast.hide()} or using an `[x-close]` button.
   */
  extend(ms: number): void
}

let globalToaster: ToasterImpl | null = null

/**
 * init initializes the toaster with the specified options. Calling init is
 * optional if you don't need to change the default options.
 *
 * - `toasterTarget`: a selector for the element to which the toaster will be
 *   appended (default: `"body"`)
 * - `templateSelector`: a selector for the toast template element (default:
 *   `"[x-toast-template]"`)
 * - `removeDelay`: how long to keep toasts in the DOM after they are marked
 *   hidden, in milliseconds, useful for animations (default: `0`)
 * - `reverse`: whether to display new toasts at the top. When your toaster is
 *   at the top of the page, set `reverse` to true, and when it's at the bottom,
 *   set it to false (default: `false`)
 * - `gap`: spacing between toasts, in pixels (default: `12`)
 * - `maxToasts`: the maximum number of toasts to display at once; excess toasts
 *   will be hidden automatically (default: `5`)
 *
 * After initialization, {@link show()} will use the specified options.
 *
 * @returns the initialized Toaster instance
 * @throws if there were issues with custom element registration or the toast
 * template
 */
export function init(options?: Partial<ToasterOptions>): Toaster
export function init({
  toasterTarget = defaultToasterTarget,
  templateSelector = defaultTemplateSelector,
  removeDelay = defaultRemoveDelay,
  reverse = false,
  gap = defaultGap,
  maxToasts = defaultMaxToasts,
}: Partial<ToasterOptions> = {}): Toaster {
  defineCustomElements()

  const templateElement = validateTemplate(templateSelector)

  const target = document.querySelector<HTMLElement>(toasterTarget)
  if (!target) {
    error("couldn't find the toaster target element.")
  }

  const toaster = new ToasterImpl(
    templateElement,
    removeDelay,
    reverse,
    gap,
    maxToasts
  )
  target.appendChild(toaster)

  globalToaster = toaster

  return toaster
}

/**
 * show displays a toast. It calls {@link init()} internally if it hasn't been
 * called yet.
 *
 * This overload uses the default duration of 5 seconds. Pass an object instead
 * to customize the duration and other options.
 */
export function show(message: string): Toast | null
/**
 * show displays a toast with the specified options. It calls {@link init()}
 * internally if it hasn't been called yet.
 *
 * - `message` **(required)**: the message to display in the toast (put into
 *   `[x-message]`)
 * - `title`: the title of the toast (put into `[x-title]`)
 * - `duration`: the duration for which the toast should be visible (in
 *   milliseconds), set to -1 to disable auto-dismissal (default: `5000`)
 * - `class`: additional CSS classes to apply to the toast
 * - `template`: a custom template for this toast only (default: use the
 *   template from {@link init()})
 */
export function show(options: ToastOptions): Toast
export function show(messageOrOptions: string | ToastOptions): Toast {
  if (!globalToaster) {
    init()
    if (!globalToaster) {
      error('')
    }
  }

  return globalToaster.show(messageOrOptions as any)
}

class ToasterImpl extends HTMLElement implements Toaster {
  #toasts = new Map<string, ToastImpl>()
  #reverse: boolean
  #gap: number
  #maxToasts: number

  constructor(
    public template: HTMLTemplateElement,
    public removeDelay: number,
    reverse: boolean,
    gap: number,
    maxToasts: number
  ) {
    super()
    this.#reverse = reverse
    this.#gap = gap
    this.#maxToasts = maxToasts
  }

  show(message: string): Toast
  show(options: ToastOptions): Toast
  show(options: string | ToastOptions): Toast {
    if (typeof options === 'string') {
      options = { message: options }
    }

    const toast = new ToastImpl(this, options)
    this.appendChild(toast)
    return toast
  }

  #positionToasts() {
    const toasts = Array.from(this.#toasts.values())
    if (this.#reverse) {
      toasts.reverse()
    }
    const heights = toasts.map((toast) => toast.getBoundingClientRect().height)

    let offset = 0

    if (!this.#reverse) {
      let totalY = 0
      for (const height of heights) {
        totalY += height
        totalY += this.#gap
      }
      offset = -totalY + this.#gap
    }

    let y = 0
    for (const [i, height] of heights.entries()) {
      toasts[i]!.style.transform = `translateY(${y + offset}px)`
      y += height
      y += this.#gap
    }

    this.#limitToasts()
  }

  #limitToasts() {
    const toasts = Array.from(this.#toasts.values())
    if (toasts.length > this.#maxToasts) {
      toasts.slice(0, toasts.length - this.#maxToasts).forEach((toast) => {
        toast.hide()
      })
    }
  }

  insertToast(toast: ToastImpl) {
    this.#toasts.set(toast.id, toast)
    this.#positionToasts()
  }

  removeToast(toast: ToastImpl) {
    this.#toasts.delete(toast.id)
    this.#positionToasts()
  }

  connectedMoveCallback() {}
}

class ToastImpl extends HTMLElement implements Toast {
  #timeout: number | null = null
  readonly #toaster: ToasterImpl
  readonly #options: ToastOptions
  readonly #internals: ElementInternals

  constructor(toaster: ToasterImpl, options: ToastOptions) {
    super()
    this.#toaster = toaster
    this.#options = options
    this.#internals = this.attachInternals()
  }

  connectedCallback() {
    this.id = generateId()

    const template = this.#options.template ?? this.#toaster.template
    this.appendChild(template.content.cloneNode(true))

    const titleElement = this.querySelector(defaultTitleSelector)
    const messageElement = this.querySelector(defaultMessageSelector)!

    if (this.#options.title) {
      if (!titleElement) {
        error(
          `a ${defaultTitleSelector} element is required when displaying a toast with a title.`
        )
      }
      titleElement.textContent = this.#options.title
    }

    messageElement.textContent = this.#options.message

    const closeButtons = this.querySelectorAll(defaultCloseButtonSelector)
    for (const closeButton of Array.from(closeButtons)) {
      closeButton.addEventListener('click', () => {
        this.hide()
      })
    }

    this.extend(this.#options.duration ?? defaultDuration)
    if (this.#options.class) {
      this.classList.add(this.#options.class)
    }

    requestAnimationFrame(() => {
      // https://developer.mozilla.org/en-US/docs/Web/API/CustomStateSet
      ;(this.#internals.states as any).add(State.Visible)
    })

    this.#toaster.insertToast(this)
  }

  disconnectedCallback() {
    if (this.#timeout) {
      clearTimeout(this.#timeout)
      this.#timeout = null
    }
    this.#toaster.removeToast(this)
  }

  connectedMoveCallback() {
    // no-op
  }

  hide() {
    ;(this.#internals.states as any).delete(State.Visible)
    if (this.#timeout) {
      clearTimeout(this.#timeout)
      this.#timeout = null
    }
    this.#toaster.removeToast(this)
    setTimeout(() => {
      this.remove()
    }, this.#toaster.removeDelay)
  }

  extend(ms: number) {
    if (this.#timeout) {
      clearTimeout(this.#timeout)
      this.#timeout = null
    }
    if (ms === -1) {
      return
    }
    this.#timeout = setTimeout(() => {
      this.hide()
    }, ms) as unknown as number
  }
}

function defineCustomElements() {
  const existingToasterElement = customElements.get(Element.Toaster)
  if (existingToasterElement && existingToasterElement !== ToasterImpl) {
    error(`a different custom ${Element.Toaster} element is already defined.`)
  }
  const existingToastElement = customElements.get(Element.Toast)
  if (existingToastElement && existingToastElement !== ToastImpl) {
    error(`a different custom ${Element.Toast} element is already defined.`)
  }

  customElements.define(Element.Toaster, ToasterImpl)
  customElements.define(Element.Toast, ToastImpl)
}

function validateTemplate(templateSelector: string): HTMLTemplateElement {
  const templateElement =
    document.querySelector<HTMLTemplateElement>(templateSelector)
  if (!templateElement) {
    if (templateSelector === defaultTemplateSelector) {
      error(`no ${Attribute.Template} <template> found.`)
    } else {
      error(`couldn't find <template> matching ${templateSelector}.`)
    }
  }

  if (templateElement.tagName !== 'TEMPLATE') {
    error(`the toast template element must be a <template> element.`)
  }

  const templateContent = templateElement.content.cloneNode(true) as HTMLElement
  const titleElement =
    templateContent.querySelector<HTMLElement>(defaultTitleSelector)
  if (!titleElement) {
    warning(`couldn't find an ${defaultTitleSelector} element.`)
  }

  const messageElement = templateContent.querySelector<HTMLElement>(
    defaultMessageSelector
  )
  if (!messageElement) {
    error(`couldn't find an ${defaultMessageSelector} element.`)
  }

  return templateElement
}

function warning(message: any) {
  console.warn(`x-toaster: ${message}`)
}

function error(message: any): never {
  throw new Error(`x-toaster: ${message}`)
}

function generateId() {
  return Math.random().toString(36).substring(2, 15)
}
