import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { applyTheme, subscribeToSystemTheme } from '../theme'

describe('theme utilities', () => {
  let metaColorScheme: HTMLMetaElement

  beforeEach(() => {
    document.documentElement.classList.remove('dark')
    document.head.innerHTML = ''
    metaColorScheme = document.createElement('meta')
    metaColorScheme.name = 'color-scheme'
    metaColorScheme.content = 'light dark'
    document.head.appendChild(metaColorScheme)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.documentElement.classList.remove('dark')
    document.head.innerHTML = ''
  })

  it('applies dark class and meta color-scheme for explicit dark and light modes', () => {
    expect(applyTheme('dark', false)).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(metaColorScheme.content).toBe('dark')

    expect(applyTheme('light', true)).toBe(false)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(metaColorScheme.content).toBe('light')
  })

  it('follows prefersDark and sets meta content to light dark when theme is system', () => {
    expect(applyTheme('system', true)).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(metaColorScheme.content).toBe('light dark')

    expect(applyTheme('system', false)).toBe(false)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(metaColorScheme.content).toBe('light dark')
  })

  it('subscribes to matchMedia change events and cleans up on unsubscribe', () => {
    let changeListener: ((e: MediaQueryListEvent) => void) | null = null
    const addEventListener = vi.fn((event: string, cb: EventListenerOrEventListenerObject) => {
      if (event === 'change' && typeof cb === 'function') {
        changeListener = cb as (e: MediaQueryListEvent) => void
      }
    })
    const removeEventListener = vi.fn()

    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        media: '(prefers-color-scheme: dark)',
        addEventListener,
        removeEventListener
      }))
    )

    const onChange = vi.fn()
    const unsubscribe = subscribeToSystemTheme(onChange)

    expect(addEventListener).toHaveBeenCalledWith('change', expect.any(Function))
    changeListener!({ matches: true } as MediaQueryListEvent)
    expect(onChange).toHaveBeenCalledWith(true)

    unsubscribe()
    expect(removeEventListener).toHaveBeenCalledWith('change', expect.any(Function))
  })
})
