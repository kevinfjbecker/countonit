import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import DailyGoalSettingsCard from '../DailyGoalSettingsCard.vue'
import { useTrackerStore } from '@/stores/tracker'
import { InMemoryStorageAdapter } from '@/storage/InMemoryStorageAdapter'

describe('DailyGoalSettingsCard.vue', () => {
  let store: ReturnType<typeof useTrackerStore>
  let storage: InMemoryStorageAdapter

  beforeEach(async () => {
    setActivePinia(createPinia())
    storage = new InMemoryStorageAdapter()
    store = useTrackerStore()
    await store.initialize(storage)
  })

  it('renders initial daily goal value and preset buttons', () => {
    const wrapper = mount(DailyGoalSettingsCard)

    const input = wrapper.find<HTMLInputElement>('[data-testid="daily-goal-input"]')
    expect(input.element.value).toBe('50')

    const presets = wrapper.findAll('[data-testid^="preset-goal-btn-"]')
    expect(presets.length).toBe(4) // 25, 50, 75, 100
  })

  it('clicking a preset button updates the store and the input field', async () => {
    const wrapper = mount(DailyGoalSettingsCard)

    const preset75 = wrapper.find('[data-testid="preset-goal-btn-75"]')
    await preset75.trigger('click')

    expect(store.dailyPointGoalValue).toBe(75)
    const input = wrapper.find<HTMLInputElement>('[data-testid="daily-goal-input"]')
    expect(input.element.value).toBe('75')
  })

  it('typing a valid number and saving updates the store', async () => {
    const wrapper = mount(DailyGoalSettingsCard)

    const input = wrapper.find<HTMLInputElement>('[data-testid="daily-goal-input"]')
    await input.setValue('80')

    const saveBtn = wrapper.find('[data-testid="save-goal-btn"]')
    await saveBtn.trigger('click')

    expect(store.dailyPointGoalValue).toBe(80)
  })

  it('validates against non-positive integers', async () => {
    const wrapper = mount(DailyGoalSettingsCard)

    const input = wrapper.find<HTMLInputElement>('[data-testid="daily-goal-input"]')
    await input.setValue('0')

    const saveBtn = wrapper.find('[data-testid="save-goal-btn"]')
    await saveBtn.trigger('click')

    expect(wrapper.find('[data-testid="goal-error-message"]').text()).toContain('positive integer')
    expect(store.dailyPointGoalValue).toBe(50) // unchanged

    await input.setValue('-10')
    await saveBtn.trigger('click')
    expect(wrapper.find('[data-testid="goal-error-message"]').text()).toContain('positive integer')
    expect(store.dailyPointGoalValue).toBe(50)

    await input.setValue('45.5')
    await saveBtn.trigger('click')
    expect(wrapper.find('[data-testid="goal-error-message"]').text()).toContain('positive integer')
    expect(store.dailyPointGoalValue).toBe(50)
  })

  it('toggles celebration effect in the store', async () => {
    const wrapper = mount(DailyGoalSettingsCard)

    const toggle = wrapper.find<HTMLInputElement>('[data-testid="celebration-toggle"]')
    expect(toggle.element.checked).toBe(true)

    await toggle.setValue(false)
    expect(store.dailyPointGoal?.celebrationEnabled).toBe(false)

    await toggle.setValue(true)
    expect(store.dailyPointGoal?.celebrationEnabled).toBe(true)
  })
})
