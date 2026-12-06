import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ThemeSettingsCard from '../ThemeSettingsCard.vue'
import { useTrackerStore } from '@/stores/tracker'
import { InMemoryStorageAdapter } from '@/storage/InMemoryStorageAdapter'

describe('ThemeSettingsCard.vue', () => {
  let store: ReturnType<typeof useTrackerStore>
  let storage: InMemoryStorageAdapter

  beforeEach(async () => {
    setActivePinia(createPinia())
    storage = new InMemoryStorageAdapter()
    store = useTrackerStore()
    await store.initialize(storage)
  })

  it('renders System, Light, and Dark options with icons and reflects current store theme', () => {
    const wrapper = mount(ThemeSettingsCard)

    const systemBtn = wrapper.find('[data-testid="theme-option-system"]')
    const lightBtn = wrapper.find('[data-testid="theme-option-light"]')
    const darkBtn = wrapper.find('[data-testid="theme-option-dark"]')

    expect(systemBtn.exists()).toBe(true)
    expect(lightBtn.exists()).toBe(true)
    expect(darkBtn.exists()).toBe(true)

    expect(systemBtn.attributes('aria-checked')).toBe('true')
    expect(lightBtn.attributes('aria-checked')).toBe('false')
    expect(darkBtn.attributes('aria-checked')).toBe('false')
  })

  it('updates store theme when Dark, Light, or System option is clicked', async () => {
    const wrapper = mount(ThemeSettingsCard)

    await wrapper.find('[data-testid="theme-option-dark"]').trigger('click')
    expect(store.settings.theme).toBe('dark')
    expect(wrapper.find('[data-testid="theme-option-dark"]').attributes('aria-checked')).toBe('true')
    expect(wrapper.find('[data-testid="theme-option-system"]').attributes('aria-checked')).toBe('false')

    await wrapper.find('[data-testid="theme-option-light"]').trigger('click')
    expect(store.settings.theme).toBe('light')
    expect(wrapper.find('[data-testid="theme-option-light"]').attributes('aria-checked')).toBe('true')

    await wrapper.find('[data-testid="theme-option-system"]').trigger('click')
    expect(store.settings.theme).toBe('system')
    expect(wrapper.find('[data-testid="theme-option-system"]').attributes('aria-checked')).toBe('true')
  })
})
