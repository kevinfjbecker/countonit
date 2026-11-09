import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import LogView from '../LogView.vue'
import { useTrackerStore } from '@/stores/tracker'
import { InMemoryStorageAdapter } from '@/storage/InMemoryStorageAdapter'

describe('LogView', () => {
  let store: ReturnType<typeof useTrackerStore>
  let storage: InMemoryStorageAdapter

  beforeEach(async () => {
    setActivePinia(createPinia())
    store = useTrackerStore()
    storage = new InMemoryStorageAdapter()
    await store.initialize(storage)
  })

  it('renders a grid of active event types from the store', () => {
    const wrapper = mount(LogView)

    // Starter seed contains 5 active event types
    expect(wrapper.text()).toContain('Glass of Water')
    expect(wrapper.text()).toContain('Cup of Coffee')
    expect(wrapper.text()).toContain('Set of 10 Push-ups')
    expect(wrapper.text()).toContain('Floss Teeth')
    expect(wrapper.text()).toContain('Haircut / Shave')

    const cards = wrapper.findAllComponents({ name: 'EventCard' })
    expect(cards.length).toBe(5)
  })

  it('shows loading state when store is not yet initialized', () => {
    setActivePinia(createPinia())
    const uninitializedStore = useTrackerStore()
    expect(uninitializedStore.isInitialized).toBe(false)

    const wrapper = mount(LogView)
    expect(wrapper.find('[data-testid="loading-state"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Loading event types...')
  })

  it('does not render archived event types in the grid', async () => {
    const water = store.eventTypes.find(e => e.id === 'seed-et-water')
    if (water) {
      await store.archiveEventType(water.id)
    }

    const wrapper = mount(LogView)
    expect(wrapper.text()).not.toContain('Glass of Water')
    const cards = wrapper.findAllComponents({ name: 'EventCard' })
    expect(cards.length).toBe(4)
  })

  it('renders reorder mode toggle and allows reordering cards with move up/down controls', async () => {
    const wrapper = mount(LogView)

    // Reorder toggle button exists
    const toggleReorderBtn = wrapper.find('[data-testid="toggle-reorder-mode-btn"]')
    expect(toggleReorderBtn.exists()).toBe(true)

    // Reorder controls should not be visible initially
    expect(wrapper.find('[data-testid="reorder-controls-seed-et-water"]').exists()).toBe(false)

    // Turn on reorder mode
    await toggleReorderBtn.trigger('click')
    expect(wrapper.find('[data-testid="reorder-controls-seed-et-water"]').exists()).toBe(true)

    const initialFirstId = store.activeEventTypes[0].id
    const initialSecondId = store.activeEventTypes[1].id

    // Move first item down
    const moveDownBtn = wrapper.find(`[data-testid="move-down-card-${initialFirstId}"]`)
    expect(moveDownBtn.exists()).toBe(true)
    await moveDownBtn.trigger('click')

    // Store order should update
    expect(store.activeEventTypes[0].id).toBe(initialSecondId)
    expect(store.activeEventTypes[1].id).toBe(initialFirstId)

    // Move second item up
    const moveUpBtn = wrapper.find(`[data-testid="move-up-card-${initialFirstId}"]`)
    expect(moveUpBtn.exists()).toBe(true)
    await moveUpBtn.trigger('click')

    expect(store.activeEventTypes[0].id).toBe(initialFirstId)
    expect(store.activeEventTypes[1].id).toBe(initialSecondId)

    // Turn off reorder mode
    await toggleReorderBtn.trigger('click')
    expect(wrapper.find('[data-testid="reorder-controls-seed-et-water"]').exists()).toBe(false)
  })

  it('supports HTML5 drag-and-drop reordering on cards', async () => {
    const wrapper = mount(LogView)

    const initialFirstId = store.activeEventTypes[0].id
    const initialSecondId = store.activeEventTypes[1].id

    const cardContainers = wrapper.findAll('[data-testid^="log-card-container-"]')
    expect(cardContainers.length).toBeGreaterThan(1)

    const dataTransfer = {
      data: {} as Record<string, string>,
      setData(key: string, val: string) { this.data[key] = val },
      getData(key: string) { return this.data[key] }
    }

    // Drag start on first card
    await cardContainers[0].trigger('dragstart', { dataTransfer })
    // Drop on second card
    await cardContainers[1].trigger('drop', { dataTransfer })

    expect(store.activeEventTypes[0].id).toBe(initialSecondId)
    expect(store.activeEventTypes[1].id).toBe(initialFirstId)
  })

  it('logs an occurrence with immutable snapshot on card tap', async () => {
    const wrapper = mount(LogView)

    const initialCount = store.occurrences.length
    expect(initialCount).toBe(0)

    // Find the Glass of Water button
    const waterButton = wrapper.find('button[aria-label*="Glass of Water"]')
    expect(waterButton.exists()).toBe(true)

    await waterButton.trigger('click')
    await flushPromises()

    expect(store.occurrences.length).toBe(1)
    const logged = store.occurrences[0]
    expect(logged.eventTypeId).toBe('seed-et-water')
    expect(logged.quantity).toBe(1)
    expect(logged.snapshot).toEqual({
      eventTypeName: 'Glass of Water',
      unit: 'glass',
      basePoints: 5,
      calculatedPoints: 5,
      taxonomyNodeId: 'seed-node-hydration'
    })
  })

  it('displays undo toast when an occurrence is logged and allows undoing it', async () => {
    const wrapper = mount(LogView)

    expect(wrapper.find('[data-testid="undo-toast"]').exists()).toBe(false)

    // Tap Glass of Water (+5 pts)
    const waterButton = wrapper.find('button[aria-label*="Glass of Water"]')
    await waterButton.trigger('click')
    await flushPromises()

    // Toast should appear
    expect(wrapper.find('[data-testid="undo-toast"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Logged Glass of Water')
    expect(wrapper.text()).toContain('+5 pts')
    expect(store.occurrences.length).toBe(1)

    // Click Undo
    const undoButton = wrapper.find('button[data-testid="undo-btn"]')
    expect(undoButton.exists()).toBe(true)
    await undoButton.trigger('click')
    await flushPromises()

    // Occurrence should be undone (removed)
    expect(store.occurrences.length).toBe(0)
    expect(wrapper.find('[data-testid="undo-toast"]').exists()).toBe(false)
  })

  it('updates undo toast when a subsequent card is tapped', async () => {
    const wrapper = mount(LogView)

    // Tap Water (+5 pts)
    const waterButton = wrapper.find('button[aria-label*="Glass of Water"]')
    await waterButton.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Logged Glass of Water')

    // Tap Coffee (-2 pts)
    const coffeeButton = wrapper.find('button[aria-label*="Cup of Coffee"]')
    await coffeeButton.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Logged Cup of Coffee')
    expect(wrapper.text()).toContain('-2 pts')
    expect(store.occurrences.length).toBe(2)

    // Undo should undo the most recent one (Coffee)
    const undoButton = wrapper.find('button[data-testid="undo-btn"]')
    await undoButton.trigger('click')
    await flushPromises()

    expect(store.occurrences.length).toBe(1)
    expect(store.occurrences[0].snapshot.eventTypeName).toBe('Glass of Water')
  })

  it('displays empty state when no active event types exist', async () => {
    await store.resetState()
    const wrapper = mount(LogView)

    expect(wrapper.text()).toContain('No event types found')
    const cards = wrapper.findAllComponents({ name: 'EventCard' })
    expect(cards.length).toBe(0)
  })

  it('opens quantity stepper bottom sheet when custom quantity button is clicked and logs custom occurrence', async () => {
    const wrapper = mount(LogView)

    // Find the custom quantity button on the Pushups card
    // In seed: Pushups has basePoints: 10, defaultIncrement: 1, unit: 'sets' (or similar)
    const pushupsCard = wrapper.findAllComponents({ name: 'EventCard' }).find(c => c.text().includes('Push-ups'))
    expect(pushupsCard).toBeDefined()

    const moreBtn = pushupsCard!.find('[data-testid="custom-quantity-button"]')
    expect(moreBtn.exists()).toBe(true)

    await moreBtn.trigger('click')
    await flushPromises()

    // Quantity modal should be visible
    const modal = wrapper.findComponent({ name: 'QuantityStepperModal' })
    expect(modal.exists()).toBe(true)
    expect(modal.props('modelValue')).toBe(true)

    // Input custom quantity: 3
    const input = modal.find<HTMLInputElement>('[data-testid="quantity-input"]')
    await input.setValue('3')

    // Submit form
    const form = modal.find('form')
    await form.trigger('submit.prevent')
    await flushPromises()

    // Modal should close
    expect(modal.props('modelValue')).toBe(false)

    // Store should have recorded the occurrence with quantity: 3 and scaled points
    expect(store.occurrences.length).toBe(1)
    const occ = store.occurrences[0]
    expect(occ.quantity).toBe(3)
    // Pushups base points: 10 => 10 * 3 = 30 pts
    expect(occ.snapshot.calculatedPoints).toBe(30)

    // Undo toast should show +30 pts
    expect(wrapper.find('[data-testid="undo-toast"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('+30 pts')
  })

  it('selects a Subtype in the quick-log sheet and logs occurrence with subtype snapshot and point override', async () => {
    const wrapper = mount(LogView)

    // Find Coffee card in starter seed (Cup of Coffee: basePoints -2, subtypes: Espresso [-1], Cold Brew [-3])
    const coffeeCard = wrapper.findAllComponents({ name: 'EventCard' }).find(c => c.text().includes('Cup of Coffee'))
    expect(coffeeCard).toBeDefined()

    const moreBtn = coffeeCard!.find('[data-testid="custom-quantity-button"]')
    await moreBtn.trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent({ name: 'QuantityStepperModal' })
    expect(modal.exists()).toBe(true)
    expect(modal.find('[data-testid="subtype-selection"]').exists()).toBe(true)

    // Select Espresso subtype (pointOverride: -1)
    const espressoBtn = modal.find('[data-testid="subtype-option-seed-sub-espresso"]')
    expect(espressoBtn.exists()).toBe(true)
    await espressoBtn.trigger('click')

    // Submit form with quantity = 2
    const input = modal.find<HTMLInputElement>('[data-testid="quantity-input"]')
    await input.setValue('2')

    const form = modal.find('form')
    await form.trigger('submit.prevent')
    await flushPromises()

    // Store occurrence check
    expect(store.occurrences.length).toBe(1)
    const occ = store.occurrences[0]
    expect(occ.eventTypeId).toBe('seed-et-coffee')
    expect(occ.subtypeId).toBe('seed-sub-espresso')
    expect(occ.subtypeName).toBe('Espresso')
    expect(occ.quantity).toBe(2)
    expect(occ.snapshot.basePoints).toBe(-1)
    expect(occ.snapshot.calculatedPoints).toBe(-2) // -1 * 2

    // Undo toast should show -2 pts
    expect(wrapper.find('[data-testid="undo-toast"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('-2 pts')
  })
})


