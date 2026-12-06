import type { AppSettings } from '@/types/domain'

export type ThemePreference = AppSettings['theme']

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)'

/**
 * Returns whether the user's OS/browser currently prefers a dark color scheme.
 */
export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia(DARK_MEDIA_QUERY).matches
}

/**
 * Applies the resolved theme to `document.documentElement` (`.dark` class)
 * and updates `<meta name="color-scheme">` if present. Returns whether dark mode is active.
 */
export function applyTheme(
  theme: ThemePreference,
  prefersDark: boolean = getSystemPrefersDark()
): boolean {
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark)

  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', isDark)
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
    if (meta) {
      meta.content = theme === 'system' ? 'light dark' : theme
    }
  }

  return isDark
}

/**
 * Subscribes to system `prefers-color-scheme: dark` changes and returns an unsubscribe function.
 */
export function subscribeToSystemTheme(onChange: (prefersDark: boolean) => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }

  const mediaQueryList = window.matchMedia(DARK_MEDIA_QUERY)
  const listener = (event: MediaQueryListEvent) => {
    onChange(event.matches)
  }

  mediaQueryList.addEventListener('change', listener)
  return () => {
    mediaQueryList.removeEventListener('change', listener)
  }
}
