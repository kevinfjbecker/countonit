import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import App from '../App.vue'
import { useTrackerStore } from '@/stores/tracker'

describe('App.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('automatically initializes store and displays seeded event types on first run', async () => {
    const wrapper = mount(App)
    await flushPromises()

    expect(wrapper.text()).toContain('Quick Log')
    expect(wrapper.text()).toContain('Glass of Water')
    expect(wrapper.text()).toContain('Cup of Coffee')
    expect(wrapper.text()).toContain('Set of 10 Push-ups')
  })

  it('switches views when clicking tabs in bottom navigation', async () => {
    const wrapper = mount(App)
    await flushPromises()

    // Switch to Dashboard
    await wrapper.find('[data-tab="dashboard"]').trigger('click')
    expect(wrapper.text()).toContain('Dashboard')

    // Switch to History
    await wrapper.find('[data-tab="history"]').trigger('click')
    expect(wrapper.text()).toContain('Activity History')

    // Switch to Settings
    await wrapper.find('[data-tab="settings"]').trigger('click')
    expect(wrapper.text()).toContain('Settings & Taxonomies')

    // Switch back to Log
    await wrapper.find('[data-tab="log"]').trigger('click')
    expect(wrapper.text()).toContain('Quick Log')
    expect(wrapper.text()).toContain('Glass of Water')
  })

  describe('theme synchronization', () => {
    afterEach(() => {
      vi.restoreAllMocks()
      document.documentElement.classList.remove('dark')
    })

    it('applies dark class dynamically and listens to matchMedia only in system mode', async () => {
      let changeListener: ((e: MediaQueryListEvent) => void) | null = null
      vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({
          matches: false,
          media: '(prefers-color-scheme: dark)',
          addEventListener: (_event: string, cb: (e: MediaQueryListEvent) => void) => {
            changeListener = cb
          },
          removeEventListener: vi.fn()
        }))
      )

      const wrapper = mount(App)
      await flushPromises()
      const store = useTrackerStore()

      expect(document.documentElement.classList.contains('dark')).toBe(false)

      // System preference changes to dark -> .dark is added
      changeListener!({ matches: true } as MediaQueryListEvent)
      expect(document.documentElement.classList.contains('dark')).toBe(true)

      // Explicit light mode -> .dark removed and ignores system dark changes
      await store.setTheme('light')
      await flushPromises()
      expect(document.documentElement.classList.contains('dark')).toBe(false)

      changeListener!({ matches: true } as MediaQueryListEvent)
      expect(document.documentElement.classList.contains('dark')).toBe(false)

      // Explicit dark mode -> .dark added and ignores system light changes
      await store.setTheme('dark')
      await flushPromises()
      expect(document.documentElement.classList.contains('dark')).toBe(true)

      changeListener!({ matches: false } as MediaQueryListEvent)
      expect(document.documentElement.classList.contains('dark')).toBe(true)

      wrapper.unmount()
    })
  })
})
