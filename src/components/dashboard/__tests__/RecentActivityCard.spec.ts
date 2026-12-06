import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import RecentActivityCard from '../RecentActivityCard.vue'
import { useTrackerStore } from '@/stores/tracker'
import { InMemoryStorageAdapter } from '@/storage/InMemoryStorageAdapter'

describe('RecentActivityCard.vue', () => {
  let store: ReturnType<typeof useTrackerStore>
  let storage: InMemoryStorageAdapter

  beforeEach(async () => {
    setActivePinia(createPinia())
    storage = new InMemoryStorageAdapter()
    store = useTrackerStore()
    await store.initialize(storage)
  })

  it('renders empty state when no occurrences have been logged today', () => {
    const wrapper = mount(RecentActivityCard)
    expect(wrapper.find('[data-testid="recent-activity-empty"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('No activity logged today')
  })

  it('renders today occurrences in reverse-chronological order with time, name, quantity, and points', async () => {
    const water = store.eventTypes.find(e => e.id === 'seed-et-water')!
    const coffee = store.eventTypes.find(e => e.id === 'seed-et-coffee')!

    const earlier = new Date()
    earlier.setHours(9, 15, 0, 0)
    const later = new Date()
    later.setHours(14, 30, 0, 0)

    await store.logOccurrence({ eventTypeId: water.id, quantity: 2, timestamp: earlier.toISOString() })
    await store.logOccurrence({ eventTypeId: coffee.id, quantity: 1, timestamp: later.toISOString() })

    const wrapper = mount(RecentActivityCard)
    const rows = wrapper.findAll('[data-testid="recent-activity-item"]')
    expect(rows).toHaveLength(2)

    // Reverse-chronological: Coffee (2:30 PM) first, Water (9:15 AM) second
    expect(rows[0].text()).toContain('Cup of Coffee')
    expect(rows[0].text()).toContain('2:30 PM')
    expect(rows[0].text()).toContain(String(coffee.basePoints))

    expect(rows[1].text()).toContain('Glass of Water')
    expect(rows[1].text()).toContain('9:15 AM')
    expect(rows[1].text()).toContain(`+${water.basePoints * 2}`)
  })

  it('deletes an occurrence on 1-tap delete and recalculates todayPoints', async () => {
    const water = store.eventTypes.find(e => e.id === 'seed-et-water')!
    await store.logOccurrence({ eventTypeId: water.id, quantity: 1 })
    expect(store.todayPoints).toBe(water.basePoints)

    const wrapper = mount(RecentActivityCard)
    const deleteBtn = wrapper.find('[data-testid="recent-activity-delete-btn"]')
    await deleteBtn.trigger('click')

    expect(store.todayOccurrences).toHaveLength(0)
    expect(store.todayPoints).toBe(0)
    expect(wrapper.find('[data-testid="recent-activity-empty"]').exists()).toBe(true)
  })
})
