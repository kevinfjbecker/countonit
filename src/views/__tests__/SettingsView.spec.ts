import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import SettingsView from '../SettingsView.vue'
import { useTrackerStore } from '@/stores/tracker'
import { InMemoryStorageAdapter } from '@/storage/InMemoryStorageAdapter'

describe('SettingsView - Event Type Management', () => {
  let store: ReturnType<typeof useTrackerStore>
  let storage: InMemoryStorageAdapter

  beforeEach(async () => {
    setActivePinia(createPinia())
    storage = new InMemoryStorageAdapter()
    store = useTrackerStore()
    await store.initialize(storage)
  })

  it('renders all active event types in settings', () => {
    const wrapper = mount(SettingsView)

    expect(wrapper.text()).toContain('Event Types')
    expect(wrapper.text()).toContain('Add New')

    // Starter event types should be present
    expect(wrapper.text()).toContain('Glass of Water')
    expect(wrapper.text()).toContain('Cup of Coffee')
    expect(wrapper.text()).toContain('Set of 10 Push-ups')
    expect(wrapper.text()).toContain('Floss Teeth')
    expect(wrapper.text()).toContain('Haircut / Shave')
  })

  it('opens create modal when Add New button is clicked', async () => {
    const wrapper = mount(SettingsView)

    expect(wrapper.find('[data-testid="editor-modal"]').exists()).toBe(false)

    const addBtn = wrapper.find('[data-testid="add-event-type-btn"]')
    await addBtn.trigger('click')

    expect(wrapper.find('[data-testid="editor-modal"]').exists()).toBe(true)
    expect(wrapper.find('#editor-modal-title').text()).toContain('New Event Type')
  })

  it('adds a new event type when submitted from create modal', async () => {
    const wrapper = mount(SettingsView)

    const addBtn = wrapper.find('[data-testid="add-event-type-btn"]')
    await addBtn.trigger('click')

    await wrapper.find('[data-testid="event-type-name-input"]').setValue('Morning Meditation')
    await wrapper.find('[data-testid="event-type-points-input"]').setValue(12)
    await wrapper.find('[data-testid="event-type-unit-input"]').setValue('session')
    await wrapper.find('[data-testid="event-type-frequency-input"]').setValue(1)

    const form = wrapper.find('form')
    await form.trigger('submit.prevent')

    // Modal closes
    expect(wrapper.find('[data-testid="editor-modal"]').exists()).toBe(false)

    // Store has the new event type
    const created = store.eventTypes.find(e => e.name === 'Morning Meditation')
    expect(created).toBeDefined()
    expect(created?.basePoints).toBe(12)
    expect(created?.defaultUnit).toBe('session')
    expect(created?.targetFrequency).toBe(1)

    // New item is rendered in the list
    expect(wrapper.text()).toContain('Morning Meditation')
  })

  it('opens edit modal pre-populated when Edit button on item is clicked and updates store on save', async () => {
    const wrapper = mount(SettingsView)

    // Find the edit button for 'Glass of Water'
    const editBtns = wrapper.findAll('[data-testid="edit-event-type-btn"]')
    expect(editBtns.length).toBeGreaterThan(0)
    await editBtns[0].trigger('click')

    expect(wrapper.find('[data-testid="editor-modal"]').exists()).toBe(true)
    expect(wrapper.find('#editor-modal-title').text()).toContain('Edit Glass of Water')

    const nameInput = wrapper.find<HTMLInputElement>('[data-testid="event-type-name-input"]')
    expect(nameInput.element.value).toBe('Glass of Water')

    // Update name and points
    await nameInput.setValue('Sparkling Water')
    await wrapper.find('[data-testid="event-type-points-input"]').setValue(7)

    const form = wrapper.find('form')
    await form.trigger('submit.prevent')

    // Check store update
    const water = store.eventTypes.find(e => e.id === 'seed-et-water')
    expect(water?.name).toBe('Sparkling Water')
    expect(water?.basePoints).toBe(7)

    expect(wrapper.text()).toContain('Sparkling Water')
  })

  it('saves configured subtypes from editor and persists them to store', async () => {
    const wrapper = mount(SettingsView)

    // Find the edit button for 'Cup of Coffee'
    const coffeeItem = wrapper.findAllComponents({ name: 'EventTypeListItem' })
      .find(c => c.props('eventType').id === 'seed-et-coffee')
    expect(coffeeItem).toBeDefined()
    const editBtn = coffeeItem!.find('[data-testid="edit-event-type-btn"]')
    await editBtn.trigger('click')

    // Modal should be open with existing coffee subtypes
    expect(wrapper.find('[data-testid="editor-modal"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="subtype-item-seed-sub-espresso"]').exists()).toBe(true)

    // Add new subtype "Decaf" with 1 pt override
    await wrapper.find('[data-testid="add-subtype-btn"]').trigger('click')
    await wrapper.find('[data-testid="subtype-name-input"]').setValue('Decaf')
    await wrapper.find('[data-testid="subtype-points-input"]').setValue(1)
    await wrapper.find('[data-testid="subtype-quantity-input"]').setValue(1)
    await wrapper.find('[data-testid="save-subtype-btn"]').trigger('click')

    // Save event type
    await wrapper.find('form').trigger('submit.prevent')

    // Verify store has the updated subtypes persisted
    const updatedCoffee = store.eventTypes.find(e => e.id === 'seed-et-coffee')!
    expect(updatedCoffee.subtypes).toHaveLength(3)
    const decafSubtype = updatedCoffee.subtypes?.find(s => s.name === 'Decaf')
    expect(decafSubtype).toBeDefined()
    expect(decafSubtype?.pointOverride).toBe(1)
  })

  it('allows archiving an event type from the editor modal and displays it in the collapsible Archived section', async () => {
    const wrapper = mount(SettingsView)

    // Initially 5 active event types, 0 archived
    expect(store.activeEventTypes).toHaveLength(5)
    expect(store.archivedEventTypes).toHaveLength(0)

    // Open editor for 'Glass of Water'
    const waterItem = wrapper.findAllComponents({ name: 'EventTypeListItem' })
      .find(c => c.props('eventType').id === 'seed-et-water')
    await waterItem!.find('[data-testid="edit-event-type-btn"]').trigger('click')

    // Click archive in modal and confirm
    await wrapper.find('[data-testid="archive-event-type-btn"]').trigger('click')
    await wrapper.find('[data-testid="confirm-archive-btn"]').trigger('click')

    // Store state verified
    expect(store.activeEventTypes).toHaveLength(4)
    expect(store.archivedEventTypes).toHaveLength(1)
    expect(store.archivedEventTypes[0].id).toBe('seed-et-water')

    // The Archived Event Types collapsible section should now exist
    const archivedSection = wrapper.find('[data-testid="archived-event-types-section"]')
    expect(archivedSection.exists()).toBe(true)
    expect(archivedSection.text()).toContain('Archived Event Types (1)')

    // Click toggle to expand archived section
    const toggleBtn = wrapper.find('[data-testid="toggle-archived-section-btn"]')
    await toggleBtn.trigger('click')

    // Archived item rendered in the list
    expect(wrapper.find('[data-testid="unarchive-event-type-btn"]').exists()).toBe(true)

    // Click restore
    await wrapper.find('[data-testid="unarchive-event-type-btn"]').trigger('click')

    // Restored in store
    expect(store.activeEventTypes).toHaveLength(5)
    expect(store.archivedEventTypes).toHaveLength(0)
  })

  it('allows moving event types up and down to reorder them', async () => {
    const wrapper = mount(SettingsView)

    const initialFirstId = store.activeEventTypes[0].id
    const initialSecondId = store.activeEventTypes[1].id

    // Find move down button on first item
    const firstItem = wrapper.findAllComponents({ name: 'EventTypeListItem' })[0]
    const moveDownBtn = firstItem.find('[data-testid="move-down-event-type-btn"]')
    expect(moveDownBtn.exists()).toBe(true)

    await moveDownBtn.trigger('click')

    // Store order swapped
    expect(store.activeEventTypes[0].id).toBe(initialSecondId)
    expect(store.activeEventTypes[1].id).toBe(initialFirstId)

    // Now move the second item up
    const newSecondItem = wrapper.findAllComponents({ name: 'EventTypeListItem' })[1]
    const moveUpBtn = newSecondItem.find('[data-testid="move-up-event-type-btn"]')
    await moveUpBtn.trigger('click')

    expect(store.activeEventTypes[0].id).toBe(initialFirstId)
    expect(store.activeEventTypes[1].id).toBe(initialSecondId)
  })

  describe('Taxonomy Tree Editor in Settings', () => {
    it('renders the taxonomy tree section with seeded nodes', () => {
      const wrapper = mount(SettingsView)

      expect(wrapper.find('[data-testid="taxonomy-tree-section"]').exists()).toBe(true)
      expect(wrapper.text()).toContain('Taxonomy Tree')
      expect(wrapper.find('[data-testid="add-root-taxonomy-btn"]').exists()).toBe(true)

      // Seeded root and child nodes should appear in tree items
      expect(wrapper.text()).toContain('Health')
      expect(wrapper.text()).toContain('Hydration')
      expect(wrapper.text()).toContain('Fitness')
      expect(wrapper.text()).toContain('Hygiene')
    })

    it('creates a new root taxonomy node via Add Root modal', async () => {
      const wrapper = mount(SettingsView)

      const addRootBtn = wrapper.find('[data-testid="add-root-taxonomy-btn"]')
      await addRootBtn.trigger('click')

      expect(wrapper.find('[data-testid="taxonomy-node-modal"]').exists()).toBe(true)

      await wrapper.find('[data-testid="taxonomy-node-name-input"]').setValue('Productivity')
      const form = wrapper.find('[data-testid="taxonomy-node-modal"] form')
      await form.trigger('submit.prevent')

      // Modal closed
      expect(wrapper.find('[data-testid="taxonomy-node-modal"]').exists()).toBe(false)

      // Store updated
      const created = store.taxonomyNodes.find(n => n.name === 'Productivity')
      expect(created).toBeDefined()
      expect(created?.parentId).toBeNull()

      // Rendered in UI
      expect(wrapper.text()).toContain('Productivity')
    })

    it('creates a child taxonomy node under an existing parent', async () => {
      const wrapper = mount(SettingsView)

      const healthNode = store.taxonomyNodes.find(n => n.name === 'Health')!
      const addChildBtn = wrapper.find(`[data-testid="add-child-node-btn-${healthNode.id}"]`)
      expect(addChildBtn.exists()).toBe(true)
      await addChildBtn.trigger('click')

      expect(wrapper.find('[data-testid="taxonomy-node-modal"]').exists()).toBe(true)
      expect(wrapper.find('#taxonomy-modal-title').text()).toContain('Add Child to "Health"')

      await wrapper.find('[data-testid="taxonomy-node-name-input"]').setValue('Sleep')
      const form = wrapper.find('[data-testid="taxonomy-node-modal"] form')
      await form.trigger('submit.prevent')

      const created = store.taxonomyNodes.find(n => n.name === 'Sleep')
      expect(created).toBeDefined()
      expect(created?.parentId).toBe(healthNode.id)
      expect(wrapper.text()).toContain('Sleep')
    })

    it('edits an existing taxonomy node', async () => {
      const wrapper = mount(SettingsView)

      const fitnessNode = store.taxonomyNodes.find(n => n.name === 'Fitness')!
      const editBtn = wrapper.find(`[data-testid="edit-node-btn-${fitnessNode.id}"]`)
      await editBtn.trigger('click')

      expect(wrapper.find('[data-testid="taxonomy-node-modal"]').exists()).toBe(true)
      expect(wrapper.find('#taxonomy-modal-title').text()).toContain('Edit Taxonomy Node')

      await wrapper.find('[data-testid="taxonomy-node-name-input"]').setValue('Strength & Fitness')
      const form = wrapper.find('[data-testid="taxonomy-node-modal"] form')
      await form.trigger('submit.prevent')

      expect(store.getTaxonomyNodeById(fitnessNode.id)?.name).toBe('Strength & Fitness')
      expect(wrapper.text()).toContain('Strength & Fitness')
    })

    it('deletes a taxonomy node with confirmation', async () => {
      const wrapper = mount(SettingsView)

      const hygieneNode = store.taxonomyNodes.find(n => n.name === 'Hygiene')!
      const deleteBtn = wrapper.find(`[data-testid="delete-node-btn-${hygieneNode.id}"]`)
      await deleteBtn.trigger('click')

      expect(wrapper.find('[data-testid="delete-taxonomy-modal"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="cascade-warning"]').exists()).toBe(true) // Has Floss Teeth and Haircut linked

      const confirmBtn = wrapper.find('[data-testid="confirm-delete-taxonomy-btn"]')
      await confirmBtn.trigger('click')

      expect(store.getTaxonomyNodeById(hygieneNode.id)).toBeUndefined()
      expect(wrapper.find(`[data-testid="taxonomy-tree-item-${hygieneNode.id}"]`).exists()).toBe(false)
    })
  })

  describe('SettingsView - Daily Goal Section', () => {
    it('renders daily point goal card and allows changing goal', async () => {
      const wrapper = mount(SettingsView)

      expect(wrapper.find('[data-testid="daily-goal-settings-card"]').exists()).toBe(true)
      expect(wrapper.text()).toContain('Daily Point Goal')
      expect(wrapper.text()).toContain('Current')
      expect(wrapper.text()).toContain('50 pts')

      // Click preset 100
      const preset100 = wrapper.find('[data-testid="preset-goal-btn-100"]')
      await preset100.trigger('click')

      expect(store.dailyPointGoalValue).toBe(100)
      expect(wrapper.text()).toContain('100 pts')
    })
  })

  describe('SettingsView - Data Backup & Export Section', () => {
    it('renders data backup card with export button and summary', () => {
      const wrapper = mount(SettingsView)

      expect(wrapper.find('[data-testid="data-backup-card"]').exists()).toBe(true)
      expect(wrapper.text()).toContain('Data Backup & Export')
      expect(wrapper.find('[data-testid="export-backup-btn"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="backup-file-size"]').exists()).toBe(true)
    })
  })

  describe('SettingsView - Theme Settings Section', () => {
    it('renders theme settings card and updates store theme on selection', async () => {
      const wrapper = mount(SettingsView)

      expect(wrapper.find('[data-testid="theme-settings-card"]').exists()).toBe(true)
      expect(wrapper.text()).toContain('Appearance')

      await wrapper.find('[data-testid="theme-option-dark"]').trigger('click')
      expect(store.settings.theme).toBe('dark')
    })
  })
})
