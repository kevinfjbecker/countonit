import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useTrackerStore } from '../tracker'
import { InMemoryStorageAdapter } from '@/storage/InMemoryStorageAdapter'
import { STORAGE_KEY_APP_STATE } from '@/storage/StorageAdapter'
import type { AppStatePayload } from '@/types/storage'

describe('useTrackerStore', () => {
  let inMemoryAdapter: InMemoryStorageAdapter

  beforeEach(() => {
    setActivePinia(createPinia())
    inMemoryAdapter = new InMemoryStorageAdapter()
  })

  it('initializes with starter seed data when storage is blank (first run)', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    expect(store.isInitialized).toBe(true)
    expect(store.activeEventTypes.length).toBeGreaterThan(0) // Seeded starter event types
    expect(store.taxonomyNodes.length).toBeGreaterThan(0)   // Seeded taxonomy nodes
    expect(store.occurrences).toEqual([])                    // No occurrences on first run
    expect(store.goals.length).toBeGreaterThanOrEqual(1)    // Default daily point goal (50)
    expect(store.dailyPointGoalValue).toBe(50)
  })

  it('hydrates existing state from storage adapter', async () => {
    const preloadedState: AppStatePayload = {
      version: 1,
      exportedAt: '2026-08-26T12:00:00.000Z',
      eventTypes: [
        {
          id: 'et-1',
          name: 'Water',
          icon: 'Droplet',
          colorBadge: 'sky',
          basePoints: 5,
          defaultUnit: 'glass',
          defaultIncrement: 1,
          targetFrequency: 8,
          createdAt: '2026-08-26T10:00:00.000Z',
          updatedAt: '2026-08-26T10:00:00.000Z'
        }
      ],
      taxonomyNodes: [
        {
          id: 'tax-1',
          name: 'Health',
          parentId: null,
          createdAt: '2026-08-26T10:00:00.000Z',
          updatedAt: '2026-08-26T10:00:00.000Z'
        }
      ],
      occurrences: [
        {
          id: 'occ-1',
          eventTypeId: 'et-1',
          timestamp: '2026-08-26T11:00:00.000Z',
          quantity: 2,
          snapshot: {
            eventTypeName: 'Water',
            unit: 'glass',
            basePoints: 5,
            calculatedPoints: 10,
            taxonomyNodeId: null
          },
          createdAt: '2026-08-26T11:00:00.000Z'
        }
      ],
      goals: [
        {
          id: 'goal-1',
          type: 'daily_points',
          targetValue: 75,
          createdAt: '2026-08-26T10:00:00.000Z',
          updatedAt: '2026-08-26T10:00:00.000Z'
        }
      ],
      settings: {
        theme: 'dark'
      }
    }

    await inMemoryAdapter.setItem(STORAGE_KEY_APP_STATE, preloadedState)

    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    expect(store.eventTypes.length).toBe(1)
    expect(store.eventTypes[0].name).toBe('Water')
    expect(store.taxonomyNodes.length).toBe(1)
    expect(store.occurrences.length).toBe(1)
    expect(store.occurrences[0].quantity).toBe(2)
    expect(store.dailyPointGoalValue).toBe(75)
    expect(store.settings.theme).toBe('dark')
  })

  it('adds an Event Type and persists to storage', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const created = await store.addEventType({
      name: 'Coffee',
      icon: 'Coffee',
      colorBadge: 'amber',
      basePoints: -2,
      defaultUnit: 'cup',
      defaultIncrement: 1,
      targetFrequency: null
    })

    expect(created.id).toBeDefined()
    expect(created.name).toBe('Coffee')
    expect(created.basePoints).toBe(-2)
    expect(store.eventTypes.some(e => e.name === 'Coffee')).toBe(true)

    // Verify persisted in storage (5 seeded + 1 Coffee = 6)
    const persisted = await inMemoryAdapter.getItem<AppStatePayload>(STORAGE_KEY_APP_STATE)
    expect(persisted?.eventTypes.some(e => e.name === 'Coffee')).toBe(true)
  })

  it('maintains Immutable Occurrence Snapshots when Event Type is updated (ADR 0002)', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Push-ups',
      icon: 'Activity',
      colorBadge: 'emerald',
      basePoints: 10,
      defaultUnit: 'set',
      defaultIncrement: 1
    })

    // Log occurrence with basePoints = 10, quantity = 2 -> calculatedPoints = 20
    const occ = await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 2
    })

    expect(occ).not.toBeNull()
    expect(occ?.snapshot.eventTypeName).toBe('Push-ups')
    expect(occ?.snapshot.basePoints).toBe(10)
    expect(occ?.snapshot.calculatedPoints).toBe(20)

    // Now modify Event Type name to "Diamond Push-ups" and basePoints to 15
    await store.updateEventType(eventType.id, {
      name: 'Diamond Push-ups',
      basePoints: 15
    })

    // Verify Event Type was updated
    const updatedEventType = store.getEventTypeById(eventType.id)
    expect(updatedEventType?.name).toBe('Diamond Push-ups')
    expect(updatedEventType?.basePoints).toBe(15)

    // Verify past occurrence snapshot remains completely unchanged
    const pastOcc = store.occurrences.find(o => o.id === occ?.id)
    expect(pastOcc?.snapshot.eventTypeName).toBe('Push-ups')
    expect(pastOcc?.snapshot.basePoints).toBe(10)
    expect(pastOcc?.snapshot.calculatedPoints).toBe(20)
  })

  it('supports Subtypes with point overrides during occurrence logging', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Coffee',
      icon: 'Coffee',
      colorBadge: 'amber',
      basePoints: 2,
      defaultUnit: 'cup',
      subtypes: [
        { id: 'sub-espresso', name: 'Espresso', pointOverride: 3 },
        { id: 'sub-decaf', name: 'Decaf', pointOverride: 1 }
      ]
    })

    const occEspresso = await store.logOccurrence({
      eventTypeId: eventType.id,
      subtypeId: 'sub-espresso',
      quantity: 2
    })

    expect(occEspresso?.subtypeId).toBe('sub-espresso')
    expect(occEspresso?.subtypeName).toBe('Espresso')
    expect(occEspresso?.snapshot.basePoints).toBe(3)
    expect(occEspresso?.snapshot.calculatedPoints).toBe(6) // 3 * 2

    const occDecaf = await store.logOccurrence({
      eventTypeId: eventType.id,
      subtypeId: 'sub-decaf',
      quantity: 1
    })

    expect(occDecaf?.snapshot.basePoints).toBe(1)
    expect(occDecaf?.snapshot.calculatedPoints).toBe(1)
  })

  it('soft-archives Event Types that have linked Occurrences (ADR 0002)', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Floss',
      icon: 'Sparkles',
      colorBadge: 'violet',
      basePoints: 5,
      defaultUnit: 'session'
    })

    const baseCount = store.activeEventTypes.length // 5 seeded + 'Floss' added above

    await store.logOccurrence({ eventTypeId: eventType.id })

    // Deleting an Event Type with linked occurrences should soft-archive it
    await store.deleteEventType(eventType.id)

    expect(store.activeEventTypes).toHaveLength(baseCount - 1)
    expect(store.archivedEventTypes).toHaveLength(1)
    expect(store.archivedEventTypes[0].id).toBe(eventType.id)
    expect(store.occurrences).toHaveLength(1) // Historical occurrences preserved
  })

  it('hard-deletes Event Types that have no linked Occurrences', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Temporary Habit',
      icon: 'Clock',
      colorBadge: 'slate',
      basePoints: 1,
      defaultUnit: 'time'
    })

    const baseCount = store.activeEventTypes.length // 5 seeded + 'Temporary Habit' added above
    await store.deleteEventType(eventType.id)
    expect(store.activeEventTypes).toHaveLength(baseCount - 1)
    expect(store.archivedEventTypes).toHaveLength(0)
  })

  it('allows unarchiving soft-archived Event Types', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Reading',
      icon: 'Book',
      colorBadge: 'indigo',
      basePoints: 10,
      defaultUnit: 'chapter'
    })

    const baseActive = store.activeEventTypes.length // 5 seeded + 'Reading' added above

    await store.archiveEventType(eventType.id)
    expect(store.activeEventTypes).toHaveLength(baseActive - 1)
    expect(store.archivedEventTypes).toHaveLength(1)

    await store.unarchiveEventType(eventType.id)
    expect(store.activeEventTypes).toHaveLength(baseActive)
    expect(store.archivedEventTypes).toHaveLength(0)
  })

  it('reorders Event Types according to provided ID list', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const e1 = await store.addEventType({ name: 'A', icon: '1', colorBadge: 'sky', basePoints: 1, defaultUnit: 'u' })
    const e2 = await store.addEventType({ name: 'B', icon: '2', colorBadge: 'sky', basePoints: 1, defaultUnit: 'u' })
    const e3 = await store.addEventType({ name: 'C', icon: '3', colorBadge: 'sky', basePoints: 1, defaultUnit: 'u' })

    await store.reorderEventTypes([e3.id, e1.id, e2.id])

    const names = store.activeEventTypes.map(e => e.name)
    // Verify the relative order of A, B, C is now C → A → B
    const iA = names.indexOf('A')
    const iB = names.indexOf('B')
    const iC = names.indexOf('C')
    expect(iC).toBeLessThan(iA)
    expect(iA).toBeLessThan(iB)
  })

  it('manages hierarchical Taxonomy Nodes (ADR 0003)', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const root = await store.addTaxonomyNode({ name: 'Health' })
    const child = await store.addTaxonomyNode({ name: 'Exercise', parentId: root.id })
    const grandchild = await store.addTaxonomyNode({ name: 'Calisthenics', parentId: child.id })

    expect(store.getTaxonomyPath(root.id)).toBe('Health')
    expect(store.getTaxonomyPath(child.id)).toBe('Health > Exercise')
    expect(store.getTaxonomyPath(grandchild.id)).toBe('Health > Exercise > Calisthenics')
  })

  it('prevents cycles and invalid parent relationships in taxonomy hierarchy', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const root = await store.addTaxonomyNode({ name: 'Root' })
    const child = await store.addTaxonomyNode({ name: 'Child', parentId: root.id })
    const grandchild = await store.addTaxonomyNode({ name: 'Grandchild', parentId: child.id })

    // Self-parenting attempt should be rejected (throw Error)
    await expect(store.updateTaxonomyNode(root.id, { parentId: root.id })).rejects.toThrow()

    // Direct cycle attempt (child becomes parent of root) should be rejected
    await expect(store.updateTaxonomyNode(root.id, { parentId: child.id })).rejects.toThrow()

    // Indirect cycle attempt (grandchild becomes parent of root) should be rejected
    await expect(store.updateTaxonomyNode(root.id, { parentId: grandchild.id })).rejects.toThrow()

    // Non-existent parentId should be rejected
    await expect(store.updateTaxonomyNode(child.id, { parentId: 'non-existent-id' })).rejects.toThrow()
    await expect(store.addTaxonomyNode({ name: 'Invalid', parentId: 'non-existent-id' })).rejects.toThrow()
  })

  it('cleans up taxonomy references when a Taxonomy Node is deleted', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const category = await store.addTaxonomyNode({ name: 'Fitness' })
    const subCategory = await store.addTaxonomyNode({ name: 'Cardio', parentId: category.id })
    const eventType = await store.addEventType({
      name: 'Jogging',
      icon: 'Flame',
      colorBadge: 'rose',
      basePoints: 10,
      defaultUnit: 'km',
      taxonomyNodeId: category.id
    })
    const childEventType = await store.addEventType({
      name: 'HIIT',
      icon: 'Flame',
      colorBadge: 'rose',
      basePoints: 15,
      defaultUnit: 'min',
      taxonomyNodeId: subCategory.id
    })

    expect(store.getEventTypeById(eventType.id)?.taxonomyNodeId).toBe(category.id)
    expect(store.getEventTypeById(childEventType.id)?.taxonomyNodeId).toBe(subCategory.id)

    // Default cascade behavior: unassigns event types, and reparents direct children to null (or we test node deletion)
    await store.deleteTaxonomyNode(category.id)
    expect(store.getEventTypeById(eventType.id)?.taxonomyNodeId).toBeNull()
    // subCategory had parentId category.id, should now have parentId null
    expect(store.getTaxonomyNodeById(subCategory.id)?.parentId).toBeNull()
    // childEventType linked to subCategory is unaffected
    expect(store.getEventTypeById(childEventType.id)?.taxonomyNodeId).toBe(subCategory.id)
  })

  it('logs, updates, and undoes occurrences', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Water',
      icon: 'Droplet',
      colorBadge: 'sky',
      basePoints: 5,
      defaultUnit: 'glass'
    })

    const occ = await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 1
    })

    expect(store.occurrences).toHaveLength(1)
    expect(store.todayPoints).toBe(5)

    // Update quantity to 3
    if (occ) {
      await store.updateOccurrence(occ.id, { quantity: 3 })
      expect(store.todayPoints).toBe(15)

      // Undo / remove occurrence
      await store.undoOccurrence(occ.id)
      expect(store.occurrences).toHaveLength(0)
      expect(store.todayPoints).toBe(0)
    }
  })

  it('computes daily point progress percentage and goal achievement status reactively', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    // Default target goal is 50, initial todayPoints is 0
    expect(store.todayPoints).toBe(0)
    expect(store.dailyPointGoalValue).toBe(50)
    expect(store.dailyPointProgressPercentage).toBe(0)
    expect(store.isDailyGoalAchieved).toBe(false)

    const eventType = await store.addEventType({
      name: 'Pushups',
      icon: 'Activity',
      colorBadge: 'emerald',
      basePoints: 10,
      defaultUnit: 'reps'
    })

    // Log 25 points (50% progress)
    await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 2.5
    })
    expect(store.todayPoints).toBe(25)
    expect(store.dailyPointProgressPercentage).toBe(50)
    expect(store.isDailyGoalAchieved).toBe(false)

    // Log another 25 points (100% progress)
    const occ2 = await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 2.5
    })
    expect(store.todayPoints).toBe(50)
    expect(store.dailyPointProgressPercentage).toBe(100)
    expect(store.isDailyGoalAchieved).toBe(true)

    // Log 10 more points (120% progress)
    await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 1
    })
    expect(store.todayPoints).toBe(60)
    expect(store.dailyPointProgressPercentage).toBe(120)
    expect(store.isDailyGoalAchieved).toBe(true)

    // Undo occurrence, progress updates reactively back to 50
    if (occ2) {
      await store.undoOccurrence(occ2.id)
      expect(store.todayPoints).toBe(35)
      expect(store.dailyPointProgressPercentage).toBe(70)
      expect(store.isDailyGoalAchieved).toBe(false)
    }
  })

  it('calculates daily points goal updates', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    expect(store.dailyPointGoalValue).toBe(50)
    expect(store.dailyPointGoal?.celebrationEnabled).toBe(true)

    await store.setDailyPointGoal(100, false)
    expect(store.dailyPointGoalValue).toBe(100)
    expect(store.dailyPointGoal?.celebrationEnabled).toBe(false)

    const persisted = await inMemoryAdapter.getItem<AppStatePayload>(STORAGE_KEY_APP_STATE)
    const dailyGoal = persisted?.goals.find(g => g.type === 'daily_points')
    expect(dailyGoal?.targetValue).toBe(100)
    expect(dailyGoal?.celebrationEnabled).toBe(false)

    // Updating only celebrationEnabled or keeping it unchanged when not passed
    await store.setDailyPointGoal(75)
    expect(store.dailyPointGoalValue).toBe(75)
    expect(store.dailyPointGoal?.celebrationEnabled).toBe(false)

    await store.setDailyPointGoalCelebration(true)
    expect(store.dailyPointGoal?.celebrationEnabled).toBe(true)
    expect(store.isDailyPointGoalCelebrationEnabled).toBe(true)

    // Validation against invalid goals
    await expect(store.setDailyPointGoal(0)).rejects.toThrow('positive integer')
    await expect(store.setDailyPointGoal(-10)).rejects.toThrow('positive integer')
    await expect(store.setDailyPointGoal(12.5)).rejects.toThrow('positive integer')
  })

  it('exports and replaces entire state via importState', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    await store.addEventType({
      name: 'Meditation',
      icon: 'Smile',
      colorBadge: 'violet',
      basePoints: 20,
      defaultUnit: 'min'
    })

    const exportData = store.exportState()
    expect(exportData.version).toBe(1)
    expect(exportData.eventTypes.some(e => e.name === 'Meditation')).toBe(true)

    // Create a new fresh store with replacement data
    const newStore = useTrackerStore()
    await newStore.initialize(inMemoryAdapter)

    const importedState: AppStatePayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      eventTypes: [
        {
          id: 'imported-1',
          name: 'Imported Routine',
          icon: 'Check',
          colorBadge: 'emerald',
          basePoints: 30,
          defaultUnit: 'rep',
          defaultIncrement: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ],
      taxonomyNodes: [],
      occurrences: [],
      goals: [
        {
          id: 'g-imported',
          type: 'daily_points',
          targetValue: 80,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ],
      settings: { theme: 'light' }
    }

    await newStore.importState(importedState)

    expect(newStore.eventTypes).toHaveLength(1)
    expect(newStore.eventTypes[0].name).toBe('Imported Routine')
    expect(newStore.dailyPointGoalValue).toBe(80)
  })

  describe('Starter Seed Data Loader', () => {
    it('seeds starter event types on first run with empty storage', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      // Should have the 5 starter event types
      expect(store.activeEventTypes.length).toBe(5)

      const names = store.activeEventTypes.map(e => e.name)
      expect(names).toContain('Glass of Water')
      expect(names).toContain('Cup of Coffee')
      expect(names).toContain('Set of 10 Push-ups')
      expect(names).toContain('Floss Teeth')
      expect(names).toContain('Haircut / Shave')
    })

    it('seeds starter taxonomy branches: Health > Hydration, Health > Fitness, Hygiene', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      const nodeNames = store.taxonomyNodes.map(n => n.name)
      expect(nodeNames).toContain('Health')
      expect(nodeNames).toContain('Hydration')
      expect(nodeNames).toContain('Fitness')
      expect(nodeNames).toContain('Hygiene')

      // Verify parent-child relationships
      const health = store.taxonomyNodes.find(n => n.name === 'Health')
      const hydration = store.taxonomyNodes.find(n => n.name === 'Hydration')
      const fitness = store.taxonomyNodes.find(n => n.name === 'Fitness')
      const hygiene = store.taxonomyNodes.find(n => n.name === 'Hygiene')

      expect(health?.parentId).toBeNull()
      expect(hydration?.parentId).toBe(health?.id)
      expect(fitness?.parentId).toBe(health?.id)
      expect(hygiene?.parentId).toBeNull()
    })

    it('seeds a 50-point daily goal', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      expect(store.dailyPointGoalValue).toBe(50)
    })

    it('wires event types to the correct taxonomy nodes', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      const hydration = store.taxonomyNodes.find(n => n.name === 'Hydration')
      const fitness = store.taxonomyNodes.find(n => n.name === 'Fitness')
      const hygiene = store.taxonomyNodes.find(n => n.name === 'Hygiene')

      const water = store.activeEventTypes.find(e => e.name === 'Glass of Water')
      const coffee = store.activeEventTypes.find(e => e.name === 'Cup of Coffee')
      const pushups = store.activeEventTypes.find(e => e.name === 'Set of 10 Push-ups')
      const floss = store.activeEventTypes.find(e => e.name === 'Floss Teeth')
      const haircut = store.activeEventTypes.find(e => e.name === 'Haircut / Shave')

      expect(water?.taxonomyNodeId).toBe(hydration?.id)
      expect(coffee?.taxonomyNodeId).toBe(hydration?.id)
      expect(pushups?.taxonomyNodeId).toBe(fitness?.id)
      expect(floss?.taxonomyNodeId).toBe(hygiene?.id)
      expect(haircut?.taxonomyNodeId).toBe(hygiene?.id)
    })

    it('does not seed when storage already has data (not a first run)', async () => {
      // Pre-populate storage with one event type
      const existingState = {
        version: 1,
        exportedAt: new Date().toISOString(),
        eventTypes: [
          {
            id: 'existing-et',
            name: 'My Custom Habit',
            icon: 'Star',
            colorBadge: 'violet',
            basePoints: 5,
            defaultUnit: 'session',
            defaultIncrement: 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }
        ],
        taxonomyNodes: [],
        occurrences: [],
        goals: [],
        settings: { theme: 'system' }
      }

      await inMemoryAdapter.setItem('countonit:v1:state', existingState)

      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      // Should only have the pre-existing event type, not the seeded ones
      expect(store.activeEventTypes).toHaveLength(1)
      expect(store.activeEventTypes[0].name).toBe('My Custom Habit')
    })

    it('persists seed data to storage after first run', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      const persisted = await inMemoryAdapter.getItem<{ eventTypes: unknown[] }>('countonit:v1:state')
      expect(persisted?.eventTypes).toHaveLength(5)
    })
  })

  it('calculates consecutive-day streaks correctly', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Water',
      icon: 'Droplet',
      colorBadge: 'sky',
      basePoints: 1,
      defaultUnit: 'glass',
      targetFrequency: 2
    })

    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    const twoDaysAgo = new Date(today)
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)
    const fourDaysAgo = new Date(today)
    fourDaysAgo.setDate(fourDaysAgo.getDate() - 4)

    // Two days ago: logged 2 glasses (achieved)
    await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 2,
      timestamp: twoDaysAgo.toISOString()
    })

    // Yesterday: logged 1 glass then 1 glass (achieved)
    await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 1,
      timestamp: yesterday.toISOString()
    })
    await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 1,
      timestamp: yesterday.toISOString()
    })

    // Today: not logged yet -> current streak is 2 (yesterday + 2 days ago)
    let streak = store.calculateStreak(eventType.id)
    expect(streak.currentStreak).toBe(2)
    expect(streak.isActiveToday).toBe(false)

    // Today: log 2 glasses -> current streak becomes 3
    await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 2,
      timestamp: today.toISOString()
    })

    streak = store.calculateStreak(eventType.id)
    expect(streak.currentStreak).toBe(3)
    expect(streak.longestStreak).toBe(3)
    expect(streak.isActiveToday).toBe(true)

    // Add four days ago entry (missed 3 days ago, so streak broke)
    await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 2,
      timestamp: fourDaysAgo.toISOString()
    })

    streak = store.calculateStreak(eventType.id)
    expect(streak.currentStreak).toBe(3)
    expect(streak.longestStreak).toBe(3)
  })

  it('returns zero streak for event types without target frequency or with null targetFrequency', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const noTargetEt = await store.addEventType({
      name: 'Coffee',
      icon: 'Coffee',
      colorBadge: 'amber',
      basePoints: -2,
      defaultUnit: 'cup',
      targetFrequency: null
    })

    await store.logOccurrence({
      eventTypeId: noTargetEt.id,
      quantity: 5
    })

    const streak = store.calculateStreak(noTargetEt.id)
    expect(streak.currentStreak).toBe(0)
    expect(streak.longestStreak).toBe(0)
    expect(streak.isActiveToday).toBe(false)
  })

  it('evaluates activeStreaks getter correctly for active target habits', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    // Seed data has Glass of Water (targetFrequency: 8), Push-ups (3), Floss (1)
    const water = store.eventTypes.find(e => e.name === 'Glass of Water')!
    expect(water).toBeDefined()

    // Log 8 glasses of water today
    await store.logOccurrence({
      eventTypeId: water.id,
      quantity: 8
    })

    const activeStreaks = store.activeStreaks
    expect(activeStreaks.length).toBeGreaterThan(0)

    const waterStreak = activeStreaks.find(s => s.eventType.id === water.id)
    expect(waterStreak).toBeDefined()
    expect(waterStreak?.todayQuantity).toBe(8)
    expect(waterStreak?.targetFrequency).toBe(8)
    expect(waterStreak?.isTargetMet).toBe(true)
    expect(waterStreak?.streak.currentStreak).toBe(1)
    expect(waterStreak?.streak.isActiveToday).toBe(true)
  })

  it('provides sortedOccurrences ordered chronologically descending (newest first)', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Push-ups',
      icon: 'Activity',
      colorBadge: 'emerald',
      basePoints: 10,
      defaultUnit: 'set'
    })

    // Log occurrences out of order
    const occMiddle = await store.logOccurrence({
      eventTypeId: eventType.id,
      timestamp: '2026-09-10T12:00:00.000Z'
    })
    const occOldest = await store.logOccurrence({
      eventTypeId: eventType.id,
      timestamp: '2026-09-08T12:00:00.000Z'
    })
    const occNewest = await store.logOccurrence({
      eventTypeId: eventType.id,
      timestamp: '2026-09-11T12:00:00.000Z'
    })

    expect(store.sortedOccurrences.map(o => o.id)).toEqual([
      occNewest?.id,
      occMiddle?.id,
      occOldest?.id
    ])
  })

  it('deletes an occurrence via deleteOccurrence and persists to storage', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Reading',
      icon: 'Book',
      colorBadge: 'violet',
      basePoints: 5,
      defaultUnit: 'page'
    })

    const occ = await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 10
    })

    expect(store.occurrences).toHaveLength(1)

    if (occ) {
      await store.deleteOccurrence(occ.id)
      expect(store.occurrences).toHaveLength(0)

      const persisted = await inMemoryAdapter.getItem<AppStatePayload>(STORAGE_KEY_APP_STATE)
      expect(persisted?.occurrences).toHaveLength(0)
    }
  })

  it('updates timestamp on an occurrence and recalculates calculated points when quantity changes', async () => {
    const store = useTrackerStore()
    await store.initialize(inMemoryAdapter)

    const eventType = await store.addEventType({
      name: 'Water',
      icon: 'Droplet',
      colorBadge: 'sky',
      basePoints: 5,
      defaultUnit: 'glass'
    })

    const occ = await store.logOccurrence({
      eventTypeId: eventType.id,
      quantity: 1,
      timestamp: '2026-09-01T10:00:00.000Z'
    })

    expect(occ?.snapshot.calculatedPoints).toBe(5)

    if (occ) {
      const updated = await store.updateOccurrence(occ.id, {
        quantity: 4,
        timestamp: '2026-09-02T15:30:00.000Z'
      })

      expect(updated?.quantity).toBe(4)
      expect(updated?.timestamp).toBe('2026-09-02T15:30:00.000Z')
      expect(updated?.snapshot.calculatedPoints).toBe(20) // 5 * 4

      const inStore = store.occurrences.find(o => o.id === occ.id)
      expect(inStore?.quantity).toBe(4)
      expect(inStore?.timestamp).toBe('2026-09-02T15:30:00.000Z')
      expect(inStore?.snapshot.calculatedPoints).toBe(20)
    }
  })

  describe('sevenDayTrend getter', () => {
    it('aggregates total points and occurrence counts across the last 7 calendar days', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      const refDate = new Date('2026-10-10T12:00:00')

      const eventType = await store.addEventType({
        name: 'Workout',
        icon: 'Dumbbell',
        colorBadge: 'emerald',
        basePoints: 30,
        defaultUnit: 'session'
      })

      // Log 2 occurrences on 2026-10-10 (refDate) -> 60 pts total
      await store.logOccurrence({
        eventTypeId: eventType.id,
        quantity: 1,
        timestamp: '2026-10-10T10:00:00'
      })
      await store.logOccurrence({
        eventTypeId: eventType.id,
        quantity: 1,
        timestamp: '2026-10-10T11:00:00'
      })

      // Log 1 occurrence on 2026-10-08 (2 days ago) -> 30 pts
      await store.logOccurrence({
        eventTypeId: eventType.id,
        quantity: 1,
        timestamp: '2026-10-08T15:00:00'
      })

      const trend = store.sevenDayTrend(refDate)

      expect(trend).toHaveLength(7)
      expect(trend[0].date).toBe('2026-10-04')
      expect(trend[6].date).toBe('2026-10-10')

      // Oct 10 (day 6) should have 60 points and 2 occurrences, goal met (60 >= 50)
      expect(trend[6].totalPoints).toBe(60)
      expect(trend[6].occurrenceCount).toBe(2)
      expect(trend[6].isGoalMet).toBe(true)

      // Oct 8 (day 4) should have 30 points and 1 occurrence, goal not met (30 < 50)
      expect(trend[4].totalPoints).toBe(30)
      expect(trend[4].occurrenceCount).toBe(1)
      expect(trend[4].isGoalMet).toBe(false)

      // Oct 9 (day 5) should have 0 points and 0 occurrences
      expect(trend[5].totalPoints).toBe(0)
      expect(trend[5].occurrenceCount).toBe(0)
      expect(trend[5].isGoalMet).toBe(false)
    })

    it('excludes occurrences outside the 7-day window (e.g. older than 6 days ago or future dates)', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      const refDate = new Date('2026-10-10T12:00:00')

      const eventType = await store.addEventType({
        name: 'Running',
        icon: 'Flame',
        colorBadge: 'rose',
        basePoints: 20,
        defaultUnit: 'km'
      })

      // Log occurrence 7 days ago (2026-10-03, outside 7-day window of 2026-10-04 to 2026-10-10)
      await store.logOccurrence({
        eventTypeId: eventType.id,
        quantity: 1,
        timestamp: '2026-10-03T10:00:00'
      })

      // Log occurrence in future (2026-10-11, outside window)
      await store.logOccurrence({
        eventTypeId: eventType.id,
        quantity: 1,
        timestamp: '2026-10-11T10:00:00'
      })

      const trend = store.sevenDayTrend(refDate)

      // Total points across the 7-day window (Oct 4 to Oct 10) should be 0
      const totalPointsInWindow = trend.reduce((sum, day) => sum + day.totalPoints, 0)
      const totalCountInWindow = trend.reduce((sum, day) => sum + day.occurrenceCount, 0)

      expect(totalPointsInWindow).toBe(0)
      expect(totalCountInWindow).toBe(0)
    })
  })

  describe('Taxonomy Category Breakdown', () => {
    it('returns empty breakdown list when no occurrences are logged for the date', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      const breakdown = store.taxonomyCategoryBreakdown(new Date('2026-10-10T12:00:00'))
      expect(breakdown).toEqual([])
    })

    it('aggregates points by direct root taxonomy node without double counting', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      const rootNode = await store.addTaxonomyNode({
        name: 'Hygiene',
        color: 'violet'
      })

      const eventType = await store.addEventType({
        name: 'Floss Teeth',
        icon: 'Sparkles',
        colorBadge: 'violet',
        basePoints: 10,
        defaultUnit: 'session',
        taxonomyNodeId: rootNode.id
      })

      await store.logOccurrence({
        eventTypeId: eventType.id,
        quantity: 2,
        timestamp: '2026-10-10T09:00:00'
      })

      const breakdown = store.taxonomyCategoryBreakdown(new Date('2026-10-10T12:00:00'))

      expect(breakdown).toHaveLength(1)
      expect(breakdown[0]).toEqual({
        nodeId: rootNode.id,
        name: 'Hygiene',
        color: 'violet',
        totalPoints: 20,
        occurrenceCount: 1,
        percentage: 100
      })
    })

    it('rolls up points from child taxonomy nodes to parent root taxonomy nodes without double counting', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      const parentNode = await store.addTaxonomyNode({
        name: 'Health',
        color: 'emerald'
      })

      const childNode1 = await store.addTaxonomyNode({
        name: 'Hydration',
        parentId: parentNode.id,
        color: 'sky'
      })

      const childNode2 = await store.addTaxonomyNode({
        name: 'Fitness',
        parentId: parentNode.id,
        color: 'emerald'
      })

      const waterType = await store.addEventType({
        name: 'Glass of Water',
        icon: 'Droplet',
        colorBadge: 'sky',
        basePoints: 5,
        defaultUnit: 'glass',
        taxonomyNodeId: childNode1.id
      })

      const pushupType = await store.addEventType({
        name: 'Set of 10 Push-ups',
        icon: 'Dumbbell',
        colorBadge: 'emerald',
        basePoints: 10,
        defaultUnit: 'set',
        taxonomyNodeId: childNode2.id
      })

      // Log 2 glasses of water (10 pts) and 3 sets of pushups (30 pts) today
      await store.logOccurrence({
        eventTypeId: waterType.id,
        quantity: 2,
        timestamp: '2026-10-10T08:00:00'
      })

      await store.logOccurrence({
        eventTypeId: pushupType.id,
        quantity: 3,
        timestamp: '2026-10-10T09:00:00'
      })

      const breakdown = store.taxonomyCategoryBreakdown(new Date('2026-10-10T12:00:00'))

      // Both child nodes roll up to parent "Health" node -> total 40 pts, 2 occurrences
      expect(breakdown).toHaveLength(1)
      expect(breakdown[0].nodeId).toBe(parentNode.id)
      expect(breakdown[0].name).toBe('Health')
      expect(breakdown[0].color).toBe('emerald')
      expect(breakdown[0].totalPoints).toBe(40)
      expect(breakdown[0].occurrenceCount).toBe(2)
      expect(breakdown[0].percentage).toBe(100)
    })

    it('handles unassigned event types gracefully under an "Other / General" category', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      const rootNode = await store.addTaxonomyNode({
        name: 'Health',
        color: 'emerald'
      })

      const healthType = await store.addEventType({
        name: 'Pushups',
        icon: 'Dumbbell',
        colorBadge: 'emerald',
        basePoints: 30,
        defaultUnit: 'set',
        taxonomyNodeId: rootNode.id
      })

      const unassignedType = await store.addEventType({
        name: 'Random Habit',
        icon: 'Activity',
        colorBadge: 'slate',
        basePoints: 10,
        defaultUnit: 'time',
        taxonomyNodeId: null
      })

      await store.logOccurrence({
        eventTypeId: healthType.id,
        quantity: 1,
        timestamp: '2026-10-10T10:00:00'
      })

      await store.logOccurrence({
        eventTypeId: unassignedType.id,
        quantity: 1,
        timestamp: '2026-10-10T11:00:00'
      })

      const breakdown = store.taxonomyCategoryBreakdown(new Date('2026-10-10T12:00:00'))

      expect(breakdown).toHaveLength(2)

      const healthCategory = breakdown.find(b => b.nodeId === rootNode.id)
      const otherCategory = breakdown.find(b => b.nodeId === 'unassigned')

      expect(healthCategory).toBeDefined()
      expect(healthCategory?.name).toBe('Health')
      expect(healthCategory?.totalPoints).toBe(30)
      expect(healthCategory?.percentage).toBe(75)

      expect(otherCategory).toBeDefined()
      expect(otherCategory?.name).toBe('Other / General')
      expect(otherCategory?.totalPoints).toBe(10)
      expect(otherCategory?.percentage).toBe(25)
    })
  })

  describe('importState and exportState', () => {
    it('exports current state cleanly', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      const payload = store.exportState()
      expect(payload.version).toBe(1)
      expect(payload.exportedAt).toBeDefined()
      expect(payload.eventTypes.length).toBe(store.eventTypes.length)
      expect(payload.taxonomyNodes.length).toBe(store.taxonomyNodes.length)
      expect(payload.occurrences).toEqual([])
      expect(payload.goals.length).toBeGreaterThanOrEqual(1)
      expect(payload.settings).toBeDefined()
    })

    it('replaces all state cleanly on importState and persists to storage', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      const newPayload: AppStatePayload = {
        version: 1,
        exportedAt: '2026-11-28T12:00:00.000Z',
        eventTypes: [
          {
            id: 'imported-et-1',
            name: 'Imported Habit',
            icon: 'Activity',
            colorBadge: 'violet',
            basePoints: 15,
            defaultUnit: 'session',
            defaultIncrement: 1,
            archived: false,
            createdAt: '2026-11-28T10:00:00.000Z',
            updatedAt: '2026-11-28T10:00:00.000Z'
          }
        ],
        taxonomyNodes: [
          {
            id: 'imported-tax-1',
            name: 'Imported Tax',
            parentId: null,
            createdAt: '2026-11-28T10:00:00.000Z',
            updatedAt: '2026-11-28T10:00:00.000Z'
          }
        ],
        occurrences: [
          {
            id: 'imported-occ-1',
            eventTypeId: 'imported-et-1',
            timestamp: '2026-11-28T11:00:00.000Z',
            quantity: 3,
            snapshot: {
              eventTypeName: 'Imported Habit',
              unit: 'session',
              basePoints: 15,
              calculatedPoints: 45,
              taxonomyNodeId: 'imported-tax-1'
            },
            createdAt: '2026-11-28T11:00:00.000Z'
          }
        ],
        goals: [
          {
            id: 'imported-goal-1',
            type: 'daily_points',
            targetValue: 120,
            celebrationEnabled: false,
            createdAt: '2026-11-28T10:00:00.000Z',
            updatedAt: '2026-11-28T10:00:00.000Z'
          }
        ],
        settings: {
          theme: 'dark',
          hapticsEnabled: false,
          confettiEnabled: false
        }
      }

      await store.importState(newPayload)

      // In-memory state updated
      expect(store.eventTypes).toHaveLength(1)
      expect(store.eventTypes[0].id).toBe('imported-et-1')
      expect(store.taxonomyNodes).toHaveLength(1)
      expect(store.taxonomyNodes[0].id).toBe('imported-tax-1')
      expect(store.occurrences).toHaveLength(1)
      expect(store.occurrences[0].id).toBe('imported-occ-1')
      expect(store.dailyPointGoalValue).toBe(120)
      expect(store.settings.theme).toBe('dark')

      // Storage updated
      const persisted = await inMemoryAdapter.getItem<AppStatePayload>(STORAGE_KEY_APP_STATE)
      expect(persisted).toBeDefined()
      expect(persisted?.eventTypes).toHaveLength(1)
      expect(persisted?.eventTypes[0].id).toBe('imported-et-1')
      expect(persisted?.occurrences[0].id).toBe('imported-occ-1')
      expect(persisted?.goals[0].targetValue).toBe(120)
    })

    it('throws error when importing invalid payload or wrong version', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      await expect(store.importState({} as any)).rejects.toThrow('Invalid or unsupported')
      await expect(store.importState({ version: 2 } as any)).rejects.toThrow('Invalid or unsupported')
    })
  })

  describe('Theme Settings', () => {
    it('defaults theme to system and persists updates via setTheme', async () => {
      const store = useTrackerStore()
      await store.initialize(inMemoryAdapter)

      expect(store.settings.theme).toBe('system')

      await store.setTheme('dark')
      expect(store.settings.theme).toBe('dark')

      // Verify persistence by re-initializing a fresh Pinia store with the same adapter
      setActivePinia(createPinia())
      const freshStore = useTrackerStore()
      await freshStore.initialize(inMemoryAdapter)
      expect(freshStore.settings.theme).toBe('dark')

      await freshStore.setTheme('light')
      expect(freshStore.settings.theme).toBe('light')
    })
  })
})


