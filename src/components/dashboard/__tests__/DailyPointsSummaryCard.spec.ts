import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { useTrackerStore } from '@/stores/tracker'
import { InMemoryStorageAdapter } from '@/storage/InMemoryStorageAdapter'
import DailyPointsSummaryCard from '../DailyPointsSummaryCard.vue'

describe('DailyPointsSummaryCard.vue', () => {
  let inMemoryAdapter: InMemoryStorageAdapter

  beforeEach(() => {
    setActivePinia(createPinia())
    inMemoryAdapter = new InMemoryStorageAdapter()
  })

  it('renders initial summary state with 0 points and default goal', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const wrapper = mount(DailyPointsSummaryCard)

    expect(wrapper.text()).toContain('0')
    expect(wrapper.text()).toContain('50')
    expect(wrapper.text()).toContain('0%')
    expect(wrapper.find('[data-testid="progress-ring"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Goal Achieved!')
  })

  it('calculates progress percentage and updates ring when points are accumulated', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Read Book',
      icon: 'BookOpen',
      colorBadge: 'indigo',
      basePoints: 25,
      defaultUnit: 'pages'
    })

    await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 1
    })

    const wrapper = mount(DailyPointsSummaryCard)

    expect(wrapper.text()).toContain('25')
    expect(wrapper.text()).toContain('50')
    expect(wrapper.text()).toContain('50%')
    expect(wrapper.text()).not.toContain('Goal Achieved!')
  })

  it('renders visual celebration state when daily goal is reached (100%+)', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Workout',
      icon: 'Dumbbell',
      colorBadge: 'emerald',
      basePoints: 50,
      defaultUnit: 'session'
    })

    await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 1
    })

    const wrapper = mount(DailyPointsSummaryCard)

    expect(wrapper.text()).toContain('50')
    expect(wrapper.text()).toContain('100%')
    expect(wrapper.find('[data-testid="goal-achieved-badge"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Goal Achieved')
  })

  it('updates reactively when an occurrence is undone', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Water',
      icon: 'Droplet',
      colorBadge: 'sky',
      basePoints: 50,
      defaultUnit: 'glass'
    })

    const occ = await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 1
    })

    const wrapper = mount(DailyPointsSummaryCard)
    expect(wrapper.text()).toContain('100%')

    if (occ) {
      await store.undoOccurrence(occ.id)
      await wrapper.vm.$nextTick()
      expect(wrapper.text()).toContain('0%')
      expect(wrapper.find('[data-testid="goal-achieved-badge"]').exists()).toBe(false)
    }
  })

  it('immediately updates progress ring and celebration when daily goal is changed', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Workout',
      icon: 'Dumbbell',
      colorBadge: 'emerald',
      basePoints: 60,
      defaultUnit: 'session'
    })

    await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 1
    })

    const wrapper = mount(DailyPointsSummaryCard)

    // With 60 pts and default goal of 50 -> 120% & goal achieved
    expect(wrapper.text()).toContain('120%')
    expect(wrapper.find('[data-testid="goal-achieved-badge"]').exists()).toBe(true)

    // Increase goal to 100 -> progress should drop to 60%, celebration badge removed
    await store.setDailyPointGoal(100)
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('60%')
    expect(wrapper.text()).toContain('Goal: 100 pts')
    expect(wrapper.text()).toContain('40 pts to goal')
    expect(wrapper.find('[data-testid="goal-achieved-badge"]').exists()).toBe(false)

    // Lower goal to 50 again with celebration disabled
    await store.setDailyPointGoal(50, false)
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('120%')
    // When celebration is disabled, glow/pulse badge is suppressed, simple badge shown
    expect(wrapper.find('[data-testid="goal-achieved-badge"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="goal-achieved-badge-simple"]').exists()).toBe(true)
  })
})
