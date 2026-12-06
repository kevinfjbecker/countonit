import { defineStore } from 'pinia'
import type {
  EventType,
  TaxonomyNode,
  Occurrence,
  Goal,
  Streak,
  ActiveStreakItem,
  DayTrendItem,
  TaxonomyCategoryBreakdownItem,
  AppSettings,
  CreateEventTypeDto,
  UpdateEventTypeDto,
  CreateTaxonomyNodeDto,
  UpdateTaxonomyNodeDto,
  LogOccurrenceDto,
  UpdateOccurrenceDto
} from '@/types/domain'
import type { StorageAdapter, AppStatePayload } from '@/types/storage'
import { STORAGE_KEY_APP_STATE, createDefaultStorageAdapter } from '@/storage'
import { buildStarterSeed } from './seed'
import { generateId } from '@/utils/id'
import { wouldCreateTaxonomyCycle } from '@/utils/taxonomy'

export function getLocalDateString(isoOrDate: string | Date = new Date()): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export interface TrackerState {
  eventTypes: EventType[]
  taxonomyNodes: TaxonomyNode[]
  occurrences: Occurrence[]
  goals: Goal[]
  settings: AppSettings
  isInitialized: boolean
}

let activeStorageAdapter: StorageAdapter | null = null

export const useTrackerStore = defineStore('tracker', {
  state: (): TrackerState => ({
    eventTypes: [],
    taxonomyNodes: [],
    occurrences: [],
    goals: [
      {
        id: 'default-daily-goal',
        type: 'daily_points',
        targetValue: 50,
        celebrationEnabled: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ],
    settings: {
      theme: 'system',
      hapticsEnabled: true,
      confettiEnabled: true
    },
    isInitialized: false
  }),

  getters: {
    activeEventTypes: (state): EventType[] => {
      return state.eventTypes
        .filter(e => !e.archived)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    },

    archivedEventTypes: (state): EventType[] => {
      return state.eventTypes.filter(e => e.archived)
    },

    getEventTypeById: (state) => {
      return (id: string): EventType | undefined => {
        return state.eventTypes.find(e => e.id === id)
      }
    },

    getTaxonomyNodeById: (state) => {
      return (id: string): TaxonomyNode | undefined => {
        return state.taxonomyNodes.find(t => t.id === id)
      }
    },

    getTaxonomyPath: (state) => {
      return (nodeId?: string | null): string => {
        if (!nodeId) return ''
        const segments: string[] = []
        let currentId: string | null | undefined = nodeId
        const visited = new Set<string>()

        while (currentId && !visited.has(currentId)) {
          visited.add(currentId)
          const node = state.taxonomyNodes.find(n => n.id === currentId)
          if (!node) break
          segments.unshift(node.name)
          currentId = node.parentId
        }

        return segments.join(' > ')
      }
    },

    sortedOccurrences: (state): Occurrence[] => {
      return [...state.occurrences].sort((a, b) => {
        return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      })
    },

    todayOccurrences: (state): Occurrence[] => {
      const todayStr = getLocalDateString(new Date())
      return state.occurrences.filter(
        occ => getLocalDateString(occ.timestamp) === todayStr
      )
    },

    todayPoints(): number {
      return this.todayOccurrences.reduce(
        (sum, occ) => sum + (occ.snapshot.calculatedPoints || 0),
        0
      )
    },

    dailyPointGoal(): Goal | undefined {
      return this.goals.find(g => g.type === 'daily_points')
    },

    dailyPointGoalValue(): number {
      return this.dailyPointGoal?.targetValue ?? 50
    },

    isDailyPointGoalCelebrationEnabled(): boolean {
      return this.dailyPointGoal?.celebrationEnabled ?? true
    },

    dailyPointProgressPercentage(): number {
      if (this.dailyPointGoalValue <= 0) return 0
      return Math.floor((this.todayPoints / this.dailyPointGoalValue) * 100)
    },

    isDailyGoalAchieved(): boolean {
      return (
        this.dailyPointGoalValue > 0 &&
        this.todayPoints >= this.dailyPointGoalValue
      )
    },

    activeStreaks(): ActiveStreakItem[] {
      const activeTypes = this.activeEventTypes.filter(
        e => e.targetFrequency !== null && e.targetFrequency !== undefined && e.targetFrequency > 0
      )

      return activeTypes
        .map(eventType => {
          const streak = this.calculateStreak(eventType.id)
          const typeOccurrences = this.todayOccurrences.filter(
            o => o.eventTypeId === eventType.id
          )
          const todayQuantity = typeOccurrences.reduce((sum, o) => sum + o.quantity, 0)
          const targetFrequency = eventType.targetFrequency!
          const isTargetMet = todayQuantity >= targetFrequency

          return {
            eventType,
            streak,
            todayQuantity,
            targetFrequency,
            isTargetMet
          }
        })
        .sort((a, b) => b.streak.currentStreak - a.streak.currentStreak)
    },

    calculateStreak: (state) => {
      return (eventTypeId: string, refDateInput: Date | string = new Date()): Streak => {
        const eventType = state.eventTypes.find(e => e.id === eventTypeId)
        if (!eventType || !eventType.targetFrequency || eventType.targetFrequency <= 0) {
          return {
            eventTypeId,
            currentStreak: 0,
            longestStreak: 0,
            lastAchievedDate: null,
            isActiveToday: false
          }
        }
        const target = eventType.targetFrequency

        const refDateObj = typeof refDateInput === 'string' ? new Date(refDateInput) : refDateInput
        const todayStr = getLocalDateString(refDateObj)

        // Filter occurrences for this event type
        const typeOccurrences = state.occurrences.filter(
          o => o.eventTypeId === eventTypeId
        )

        // Group quantity/count by local date YYYY-MM-DD
        const countByDate = new Map<string, number>()
        for (const occ of typeOccurrences) {
          const dateStr = getLocalDateString(occ.timestamp)
          const current = countByDate.get(dateStr) ?? 0
          countByDate.set(dateStr, current + occ.quantity)
        }

        // Qualifying dates where quantity >= target
        const qualifyingDates = new Set<string>()
        for (const [dateStr, count] of countByDate.entries()) {
          if (count >= target) {
            qualifyingDates.add(dateStr)
          }
        }

        const isActiveToday = qualifyingDates.has(todayStr)

        // Calculate consecutive streak working backward from today or yesterday
        let currentStreak = 0
        const checkDate = new Date(refDateObj)
        let checkStr = getLocalDateString(checkDate)

        if (qualifyingDates.has(checkStr)) {
          currentStreak++
          checkDate.setDate(checkDate.getDate() - 1)
          checkStr = getLocalDateString(checkDate)
        } else {
          // If not achieved today, check if yesterday was achieved
          checkDate.setDate(checkDate.getDate() - 1)
          checkStr = getLocalDateString(checkDate)
        }

        while (qualifyingDates.has(checkStr)) {
          currentStreak++
          checkDate.setDate(checkDate.getDate() - 1)
          checkStr = getLocalDateString(checkDate)
        }

        // Longest streak calculation across all historical dates
        const sortedDates = Array.from(qualifyingDates).sort()
        let longestStreak = 0
        let tempStreak = 0
        let prevUtcTime: number | null = null

        for (const dateStr of sortedDates) {
          const [y, m, d] = dateStr.split('-').map(Number)
          const utcTime = Date.UTC(y, m - 1, d)
          if (prevUtcTime !== null) {
            const diffDays = Math.round((utcTime - prevUtcTime) / (1000 * 60 * 60 * 24))
            if (diffDays === 1) {
              tempStreak++
            } else if (diffDays > 1) {
              tempStreak = 1
            }
          } else {
            tempStreak = 1
          }
          if (tempStreak > longestStreak) {
            longestStreak = tempStreak
          }
          prevUtcTime = utcTime
        }

        const lastAchievedDate =
          sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : null

        return {
          eventTypeId,
          currentStreak,
          longestStreak: Math.max(longestStreak, currentStreak),
          lastAchievedDate,
          isActiveToday
        }
      }
    },

    sevenDayTrend: (state) => {
      return (refDateInput: Date | string = new Date()): DayTrendItem[] => {
        const refDate = typeof refDateInput === 'string' ? new Date(refDateInput) : refDateInput
        const goal = state.goals.find(g => g.type === 'daily_points')
        const goalValue = goal?.targetValue ?? 50

        // Group points and occurrence count by local YYYY-MM-DD
        const countsByDate = new Map<string, { points: number; count: number }>()
        for (const occ of state.occurrences) {
          const dateStr = getLocalDateString(occ.timestamp)
          const current = countsByDate.get(dateStr) ?? { points: 0, count: 0 }
          countsByDate.set(dateStr, {
            points: current.points + (occ.snapshot.calculatedPoints || 0),
            count: current.count + 1
          })
        }

        const todayStr = getLocalDateString(new Date())
        const refDateStr = getLocalDateString(refDate)
        const daysOfWeek = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
        const shortDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

        const results: DayTrendItem[] = []

        // 7 calendar days ending at refDate (6 days ago through refDate)
        for (let i = 6; i >= 0; i--) {
          const d = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() - i)
          const dateStr = getLocalDateString(d)

          const dayOfWeekIdx = d.getDay()
          const dayLabel = daysOfWeek[dayOfWeekIdx]
          const dayOfWeek = shortDays[dayOfWeekIdx]
          const formattedDate = `${monthNames[d.getMonth()]} ${d.getDate()}`

          const entry = countsByDate.get(dateStr) ?? { points: 0, count: 0 }
          const isGoalMet = goalValue > 0 && entry.points >= goalValue
          const isToday = dateStr === todayStr || dateStr === refDateStr

          results.push({
            date: dateStr,
            dayLabel,
            dayOfWeek,
            formattedDate,
            totalPoints: entry.points,
            occurrenceCount: entry.count,
            isGoalMet,
            isToday
          })
        }

        return results
      }
    },

    getRootTaxonomyNode: (state) => {
      return (nodeId?: string | null): TaxonomyNode | null => {
        if (!nodeId) return null
        let currentId: string | null | undefined = nodeId
        const visited = new Set<string>()
        let lastNode: TaxonomyNode | null = null

        while (currentId && !visited.has(currentId)) {
          visited.add(currentId)
          const node = state.taxonomyNodes.find(n => n.id === currentId)
          if (!node) break
          lastNode = node
          currentId = node.parentId
        }

        return lastNode
      }
    },

    taxonomyCategoryBreakdown: (state) => {
      return (refDateInput: Date | string = new Date()): TaxonomyCategoryBreakdownItem[] => {
        const refDateObj = typeof refDateInput === 'string' ? new Date(refDateInput) : refDateInput
        const dateStr = getLocalDateString(refDateObj)

        const dateOccurrences = state.occurrences.filter(
          occ => getLocalDateString(occ.timestamp) === dateStr
        )

        if (dateOccurrences.length === 0) {
          return []
        }

        const categoryMap = new Map<
          string,
          { node: TaxonomyNode | null; totalPoints: number; occurrenceCount: number }
        >()

        for (const occ of dateOccurrences) {
          const rawNodeId =
            occ.snapshot.taxonomyNodeId !== undefined
              ? occ.snapshot.taxonomyNodeId
              : (state.eventTypes.find(e => e.id === occ.eventTypeId)?.taxonomyNodeId ?? null)

          let rootNode: TaxonomyNode | null = null
          if (rawNodeId) {
            let currentId: string | null | undefined = rawNodeId
            const visited = new Set<string>()
            while (currentId && !visited.has(currentId)) {
              visited.add(currentId)
              const node = state.taxonomyNodes.find(n => n.id === currentId)
              if (!node) break
              rootNode = node
              currentId = node.parentId
            }
          }

          const key = rootNode ? rootNode.id : 'unassigned'

          if (!categoryMap.has(key)) {
            categoryMap.set(key, {
              node: rootNode,
              totalPoints: 0,
              occurrenceCount: 0
            })
          }

          const entry = categoryMap.get(key)!
          entry.totalPoints += occ.snapshot.calculatedPoints || 0
          entry.occurrenceCount += 1
        }

        const positivePointsSum = Array.from(categoryMap.values()).reduce(
          (sum, item) => sum + Math.max(0, item.totalPoints),
          0
        )
        const totalPointsSum = Array.from(categoryMap.values()).reduce(
          (sum, item) => sum + item.totalPoints,
          0
        )
        const totalOccurrencesSum = Array.from(categoryMap.values()).reduce(
          (sum, item) => sum + item.occurrenceCount,
          0
        )

        const baseForPercentage =
          positivePointsSum > 0 ? positivePointsSum : totalPointsSum > 0 ? totalPointsSum : 0

        const results: TaxonomyCategoryBreakdownItem[] = []

        for (const [key, entry] of categoryMap.entries()) {
          let percentage = 0
          if (baseForPercentage > 0 && entry.totalPoints > 0) {
            percentage = Math.round((entry.totalPoints / baseForPercentage) * 100)
          } else if (baseForPercentage === 0 && totalOccurrencesSum > 0) {
            percentage = Math.round((entry.occurrenceCount / totalOccurrencesSum) * 100)
          }

          results.push({
            nodeId: key,
            name: entry.node ? entry.node.name : 'Other / General',
            color: entry.node?.color || 'slate',
            totalPoints: entry.totalPoints,
            occurrenceCount: entry.occurrenceCount,
            percentage
          })
        }

        return results.sort((a, b) => {
          if (b.totalPoints !== a.totalPoints) {
            return b.totalPoints - a.totalPoints
          }
          if (b.occurrenceCount !== a.occurrenceCount) {
            return b.occurrenceCount - a.occurrenceCount
          }
          return a.name.localeCompare(b.name)
        })
      }
    }
  },

  actions: {
    async initialize(adapter?: StorageAdapter): Promise<void> {
      activeStorageAdapter = adapter || createDefaultStorageAdapter()
      const saved = await activeStorageAdapter.getItem<AppStatePayload>(
        STORAGE_KEY_APP_STATE
      )

      if (saved) {
        this.eventTypes = saved.eventTypes || []
        this.taxonomyNodes = saved.taxonomyNodes || []
        this.occurrences = saved.occurrences || []
        this.goals = saved.goals || this.goals
        this.settings = saved.settings || this.settings
      } else {
        // First run: no data in storage — load the starter seed (spec §"Starter Seed Data")
        const seed = buildStarterSeed()
        this.eventTypes = seed.eventTypes
        this.taxonomyNodes = seed.taxonomyNodes
        this.occurrences = seed.occurrences
        this.goals = seed.goals
        this.settings = seed.settings
        await this.saveToStorage()
      }

      this.isInitialized = true
    },

    async saveToStorage(): Promise<void> {
      if (!activeStorageAdapter) {
        activeStorageAdapter = createDefaultStorageAdapter()
      }

      const payload: AppStatePayload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        eventTypes: this.eventTypes,
        taxonomyNodes: this.taxonomyNodes,
        occurrences: this.occurrences,
        goals: this.goals,
        settings: this.settings
      }

      await activeStorageAdapter.setItem(STORAGE_KEY_APP_STATE, payload)
    },

    async addEventType(dto: CreateEventTypeDto): Promise<EventType> {
      const now = new Date().toISOString()
      const eventType: EventType = {
        id: generateId(),
        name: dto.name,
        icon: dto.icon,
        colorBadge: dto.colorBadge,
        basePoints: dto.basePoints,
        defaultUnit: dto.defaultUnit,
        defaultIncrement: dto.defaultIncrement ?? 1,
        targetFrequency: dto.targetFrequency ?? null,
        taxonomyNodeId: dto.taxonomyNodeId ?? null,
        subtypes: dto.subtypes || [],
        archived: false,
        sortOrder: dto.sortOrder ?? this.eventTypes.length,
        createdAt: now,
        updatedAt: now
      }

      this.eventTypes.push(eventType)
      await this.saveToStorage()
      return eventType
    },

    async updateEventType(id: string, dto: UpdateEventTypeDto): Promise<EventType | null> {
      const index = this.eventTypes.findIndex(e => e.id === id)
      if (index === -1) return null

      const current = this.eventTypes[index]
      const updated: EventType = {
        ...current,
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.icon !== undefined && { icon: dto.icon }),
        ...(dto.colorBadge !== undefined && { colorBadge: dto.colorBadge }),
        ...(dto.basePoints !== undefined && { basePoints: dto.basePoints }),
        ...(dto.defaultUnit !== undefined && { defaultUnit: dto.defaultUnit }),
        ...(dto.defaultIncrement !== undefined && { defaultIncrement: dto.defaultIncrement }),
        ...(dto.targetFrequency !== undefined && { targetFrequency: dto.targetFrequency }),
        ...(dto.taxonomyNodeId !== undefined && { taxonomyNodeId: dto.taxonomyNodeId }),
        ...(dto.subtypes !== undefined && { subtypes: dto.subtypes }),
        ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
        updatedAt: new Date().toISOString()
      }

      this.eventTypes[index] = updated
      await this.saveToStorage()
      return updated
    },

    async archiveEventType(id: string): Promise<void> {
      const eventType = this.eventTypes.find(e => e.id === id)
      if (eventType) {
        eventType.archived = true
        eventType.updatedAt = new Date().toISOString()
        await this.saveToStorage()
      }
    },

    async unarchiveEventType(id: string): Promise<void> {
      const eventType = this.eventTypes.find(e => e.id === id)
      if (eventType) {
        eventType.archived = false
        eventType.updatedAt = new Date().toISOString()
        await this.saveToStorage()
      }
    },

    async deleteEventType(id: string): Promise<void> {
      const hasOccurrences = this.occurrences.some(o => o.eventTypeId === id)
      if (hasOccurrences) {
        // ADR 0002: Soft-archive if linked occurrences exist
        await this.archiveEventType(id)
      } else {
        // Hard-delete if no linked occurrences exist
        this.eventTypes = this.eventTypes.filter(e => e.id !== id)
        await this.saveToStorage()
      }
    },

    async reorderEventTypes(orderedIds: string[]): Promise<void> {
      const idOrderMap = new Map<string, number>()
      orderedIds.forEach((id, index) => {
        idOrderMap.set(id, index)
      })

      for (const eventType of this.eventTypes) {
        if (idOrderMap.has(eventType.id)) {
          eventType.sortOrder = idOrderMap.get(eventType.id)
        }
      }

      await this.saveToStorage()
    },

    async moveActiveEventType(id: string, direction: 'up' | 'down'): Promise<void> {
      const currentList = [...this.activeEventTypes]
      const index = currentList.findIndex(e => e.id === id)
      if (index === -1) return

      if (direction === 'up' && index > 0) {
        const item = currentList[index]
        currentList.splice(index, 1)
        currentList.splice(index - 1, 0, item)
        await this.reorderEventTypes(currentList.map(e => e.id))
      } else if (direction === 'down' && index < currentList.length - 1) {
        const item = currentList[index]
        currentList.splice(index, 1)
        currentList.splice(index + 1, 0, item)
        await this.reorderEventTypes(currentList.map(e => e.id))
      }
    },

    async addTaxonomyNode(dto: CreateTaxonomyNodeDto): Promise<TaxonomyNode> {
      if (dto.parentId) {
        const parentExists = this.taxonomyNodes.some(n => n.id === dto.parentId)
        if (!parentExists) {
          throw new Error(`Parent taxonomy node with id '${dto.parentId}' does not exist`)
        }
      }

      const now = new Date().toISOString()
      const node: TaxonomyNode = {
        id: generateId(),
        name: dto.name,
        parentId: dto.parentId ?? null,
        color: dto.color ?? null,
        createdAt: now,
        updatedAt: now
      }

      this.taxonomyNodes.push(node)
      await this.saveToStorage()
      return node
    },

    async updateTaxonomyNode(
      id: string,
      dto: UpdateTaxonomyNodeDto
    ): Promise<TaxonomyNode | null> {
      const index = this.taxonomyNodes.findIndex(t => t.id === id)
      if (index === -1) return null

      if (dto.parentId !== undefined && dto.parentId !== null) {
        if (dto.parentId === id) {
          throw new Error('A taxonomy node cannot be its own parent')
        }

        const parentExists = this.taxonomyNodes.some(n => n.id === dto.parentId)
        if (!parentExists) {
          throw new Error(`Parent taxonomy node with id '${dto.parentId}' does not exist`)
        }

        if (wouldCreateTaxonomyCycle(this.taxonomyNodes, id, dto.parentId)) {
          throw new Error('Cannot set parent: cycle detected in taxonomy tree')
        }
      }

      const current = this.taxonomyNodes[index]
      const updated: TaxonomyNode = {
        ...current,
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.parentId !== undefined && { parentId: dto.parentId }),
        ...(dto.color !== undefined && { color: dto.color }),
        updatedAt: new Date().toISOString()
      }

      this.taxonomyNodes[index] = updated
      await this.saveToStorage()
      return updated
    },

    async deleteTaxonomyNode(id: string): Promise<void> {
      // 1. Unassign taxonomyNodeId from linked event types
      for (const eventType of this.eventTypes) {
        if (eventType.taxonomyNodeId === id) {
          eventType.taxonomyNodeId = null
          eventType.updatedAt = new Date().toISOString()
        }
      }

      // 2. Reparent direct children to null
      for (const node of this.taxonomyNodes) {
        if (node.parentId === id) {
          node.parentId = null
          node.updatedAt = new Date().toISOString()
        }
      }

      // 3. Remove node
      this.taxonomyNodes = this.taxonomyNodes.filter(t => t.id !== id)
      await this.saveToStorage()
    },

    async logOccurrence(dto: LogOccurrenceDto): Promise<Occurrence | null> {
      const eventType = this.getEventTypeById(dto.eventTypeId)
      if (!eventType) return null

      const now = new Date().toISOString()
      const timestamp = dto.timestamp || now

      let subtypeName: string | null = null
      let basePoints = eventType.basePoints
      let quantity = dto.quantity ?? eventType.defaultIncrement ?? 1

      if (dto.subtypeId && eventType.subtypes) {
        const subtype = eventType.subtypes.find(s => s.id === dto.subtypeId)
        if (subtype) {
          subtypeName = subtype.name
          if (subtype.pointOverride !== undefined && subtype.pointOverride !== null) {
            basePoints = subtype.pointOverride
          }
          if (dto.quantity === undefined && subtype.quantityOverride !== undefined && subtype.quantityOverride !== null) {
            quantity = subtype.quantityOverride
          }
        }
      }

      const calculatedPoints = basePoints * quantity

      const occurrence: Occurrence = {
        id: generateId(),
        eventTypeId: eventType.id,
        timestamp,
        quantity,
        subtypeId: dto.subtypeId ?? null,
        subtypeName,
        snapshot: {
          eventTypeName: eventType.name,
          unit: eventType.defaultUnit,
          basePoints,
          calculatedPoints,
          taxonomyNodeId: eventType.taxonomyNodeId ?? null
        },
        createdAt: now
      }

      this.occurrences.unshift(occurrence)
      await this.saveToStorage()
      return occurrence
    },

    async undoOccurrence(occurrenceId: string): Promise<void> {
      this.occurrences = this.occurrences.filter(o => o.id !== occurrenceId)
      await this.saveToStorage()
    },

    async deleteOccurrence(occurrenceId: string): Promise<void> {
      this.occurrences = this.occurrences.filter(o => o.id !== occurrenceId)
      await this.saveToStorage()
    },

    async updateOccurrence(
      id: string,
      dto: UpdateOccurrenceDto
    ): Promise<Occurrence | null> {
      const index = this.occurrences.findIndex(o => o.id === id)
      if (index === -1) return null

      const current = this.occurrences[index]
      const quantity = dto.quantity !== undefined ? dto.quantity : current.quantity
      const timestamp = dto.timestamp !== undefined ? dto.timestamp : current.timestamp

      const calculatedPoints = current.snapshot.basePoints * quantity

      const updated: Occurrence = {
        ...current,
        quantity,
        timestamp,
        snapshot: {
          ...current.snapshot,
          calculatedPoints
        }
      }

      this.occurrences[index] = updated
      await this.saveToStorage()
      return updated
    },

    async setDailyPointGoal(targetValue: number, celebrationEnabled?: boolean): Promise<void> {
      if (!Number.isInteger(targetValue) || targetValue <= 0) {
        throw new Error('Daily point goal must be a positive integer greater than 0.')
      }

      const now = new Date().toISOString()
      const existing = this.goals.find(g => g.type === 'daily_points')
      if (existing) {
        existing.targetValue = targetValue
        if (celebrationEnabled !== undefined) {
          existing.celebrationEnabled = celebrationEnabled
        }
        existing.updatedAt = now
      } else {
        this.goals.push({
          id: generateId(),
          type: 'daily_points',
          targetValue,
          celebrationEnabled: celebrationEnabled ?? true,
          createdAt: now,
          updatedAt: now
        })
      }
      await this.saveToStorage()
    },

    async setDailyPointGoalCelebration(celebrationEnabled: boolean): Promise<void> {
      await this.setDailyPointGoal(this.dailyPointGoalValue, celebrationEnabled)
    },

    async setTheme(theme: AppSettings['theme']): Promise<void> {
      this.settings.theme = theme
      await this.saveToStorage()
    },

    exportState(): AppStatePayload {
      return {
        version: 1,
        exportedAt: new Date().toISOString(),
        eventTypes: JSON.parse(JSON.stringify(this.eventTypes)),
        taxonomyNodes: JSON.parse(JSON.stringify(this.taxonomyNodes)),
        occurrences: JSON.parse(JSON.stringify(this.occurrences)),
        goals: JSON.parse(JSON.stringify(this.goals)),
        settings: JSON.parse(JSON.stringify(this.settings))
      }
    },

    async importState(payload: AppStatePayload): Promise<void> {
      if (!payload || payload.version !== 1) {
        throw new Error('Invalid or unsupported state payload version')
      }

      this.eventTypes = payload.eventTypes || []
      this.taxonomyNodes = payload.taxonomyNodes || []
      this.occurrences = payload.occurrences || []
      this.goals = payload.goals || []
      this.settings = payload.settings || { theme: 'system' }

      await this.saveToStorage()
    },

    async resetState(): Promise<void> {
      this.eventTypes = []
      this.taxonomyNodes = []
      this.occurrences = []
      this.goals = [
        {
          id: generateId(),
          type: 'daily_points',
          targetValue: 50,
          celebrationEnabled: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ]
      this.settings = { theme: 'system', hapticsEnabled: true, confettiEnabled: true }

      await this.saveToStorage()
    }
  }
})
