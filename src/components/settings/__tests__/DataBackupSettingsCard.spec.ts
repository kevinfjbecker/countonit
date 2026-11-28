import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import DataBackupSettingsCard from '../DataBackupSettingsCard.vue'
import RestoreBackupModal from '../RestoreBackupModal.vue'
import { useTrackerStore } from '@/stores/tracker'
import { InMemoryStorageAdapter } from '@/storage/InMemoryStorageAdapter'
import * as exportUtils from '@/utils/export'
import type { AppStatePayload } from '@/types/storage'

describe('DataBackupSettingsCard', () => {
  let store: ReturnType<typeof useTrackerStore>
  let storage: InMemoryStorageAdapter

  beforeEach(async () => {
    setActivePinia(createPinia())
    storage = new InMemoryStorageAdapter()
    store = useTrackerStore()
    await store.initialize(storage)
  })

  it('renders backup export and restore card with record count and size summary', () => {
    const wrapper = mount(DataBackupSettingsCard)

    expect(wrapper.find('[data-testid="data-backup-card"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Data Backup & Export')
    expect(wrapper.find('[data-testid="export-backup-btn"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="restore-backup-btn"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="restore-file-input"]').exists()).toBe(true)

    // Summary of records
    expect(wrapper.find('[data-testid="backup-summary"]').exists()).toBe(true)
    expect(wrapper.text()).toContain(`${store.eventTypes.length} event types`)
    expect(wrapper.text()).toContain(`${store.taxonomyNodes.length} categories`)
    expect(wrapper.text()).toContain(`${store.occurrences.length} occurrences`)
  })

  it('triggers download with schema-versioned JSON payload and formatted filename on click', async () => {
    const triggerDownloadSpy = vi.spyOn(exportUtils, 'triggerJsonDownload').mockImplementation(() => {})

    const wrapper = mount(DataBackupSettingsCard)
    const exportBtn = wrapper.find('[data-testid="export-backup-btn"]')
    await exportBtn.trigger('click')

    expect(triggerDownloadSpy).toHaveBeenCalledTimes(1)
    const [payload, filename] = triggerDownloadSpy.mock.calls[0]

    expect(payload.version).toBe(1)
    expect(payload.exportedAt).toBeDefined()
    expect(payload.eventTypes).toHaveLength(store.eventTypes.length)
    expect(payload.taxonomyNodes).toHaveLength(store.taxonomyNodes.length)
    expect(payload.occurrences).toHaveLength(store.occurrences.length)
    expect(payload.goals).toHaveLength(store.goals.length)
    expect(payload.settings).toBeDefined()

    expect(filename).toMatch(/^countonit-backup-\d{4}-\d{2}-\d{2}\.json$/)

    triggerDownloadSpy.mockRestore()
  })

  it('shows success feedback or updates stats when new occurrences are added', async () => {
    const wrapper = mount(DataBackupSettingsCard)

    const initialOccurrencesCount = store.occurrences.length
    expect(wrapper.find('[data-testid="summary-occurrences-count"]').text()).toContain(`${initialOccurrencesCount}`)

    // Log an occurrence
    await store.logOccurrence({
      eventTypeId: store.eventTypes[0].id
    })

    // Assert reactivity
    expect(wrapper.find('[data-testid="summary-occurrences-count"]').text()).toContain(`${initialOccurrencesCount + 1}`)
  })

  describe('Restore Backup functionality', () => {
    it('triggers file input click when Restore Backup button is pressed', async () => {
      const wrapper = mount(DataBackupSettingsCard)
      const fileInput = wrapper.find<HTMLInputElement>('[data-testid="restore-file-input"]')
      const clickSpy = vi.spyOn(fileInput.element, 'click')

      await wrapper.find('[data-testid="restore-backup-btn"]').trigger('click')
      expect(clickSpy).toHaveBeenCalled()
    })

    it('shows confirmation dialog with parsed counts when valid JSON file is uploaded and replaces state on confirm', async () => {
      const wrapper = mount(DataBackupSettingsCard)

      const mockPayload: AppStatePayload = {
        version: 1,
        exportedAt: '2026-11-28T12:00:00.000Z',
        eventTypes: [
          {
            id: 'restored-et-1',
            name: 'Restored Habit',
            icon: 'Activity',
            colorBadge: 'emerald',
            basePoints: 10,
            defaultUnit: 'count',
            defaultIncrement: 1,
            archived: false,
            createdAt: '2026-11-28T12:00:00.000Z',
            updatedAt: '2026-11-28T12:00:00.000Z'
          }
        ],
        taxonomyNodes: [
          {
            id: 'restored-tax-1',
            name: 'Restored Category',
            parentId: null,
            createdAt: '2026-11-28T12:00:00.000Z',
            updatedAt: '2026-11-28T12:00:00.000Z'
          }
        ],
        occurrences: [
          {
            id: 'restored-occ-1',
            eventTypeId: 'restored-et-1',
            timestamp: '2026-11-28T12:00:00.000Z',
            quantity: 5,
            snapshot: {
              eventTypeName: 'Restored Habit',
              unit: 'count',
              basePoints: 10,
              calculatedPoints: 50,
              taxonomyNodeId: 'restored-tax-1'
            },
            createdAt: '2026-11-28T12:00:00.000Z'
          }
        ],
        goals: [
          {
            id: 'restored-goal-1',
            type: 'daily_points',
            targetValue: 80,
            celebrationEnabled: true,
            createdAt: '2026-11-28T12:00:00.000Z',
            updatedAt: '2026-11-28T12:00:00.000Z'
          }
        ],
        settings: {
          theme: 'dark'
        }
      }

      const file = new File([JSON.stringify(mockPayload)], 'backup.json', { type: 'application/json' })

      // Mock FileReader
      class MockFileReader {
        onload: ((e: any) => void) | null = null
        readAsText(_f: File) {
          setTimeout(() => {
            this.onload?.({ target: { result: JSON.stringify(mockPayload) } })
          }, 0)
        }
      }
      vi.stubGlobal('FileReader', MockFileReader)

      const fileInput = wrapper.find<HTMLInputElement>('[data-testid="restore-file-input"]')
      Object.defineProperty(fileInput.element, 'files', {
        value: [file]
      })

      await fileInput.trigger('change')
      // Wait for FileReader onload
      await new Promise(resolve => setTimeout(resolve, 10))
      await wrapper.vm.$nextTick()

      // Confirm modal is displayed
      const modal = wrapper.findComponent(RestoreBackupModal)
      expect(modal.exists()).toBe(true)
      expect(modal.find('[data-testid="restore-event-types-count"]').text()).toBe('1')
      expect(modal.find('[data-testid="restore-taxonomy-nodes-count"]').text()).toBe('1')
      expect(modal.find('[data-testid="restore-occurrences-count"]').text()).toBe('1')

      // Confirm replace
      await modal.find('[data-testid="confirm-restore-btn"]').trigger('click')
      await new Promise(resolve => setTimeout(resolve, 0))
      await wrapper.vm.$nextTick()

      // Modal closes
      expect(wrapper.findComponent(RestoreBackupModal).exists()).toBe(false)
      // Success alert displayed
      expect(wrapper.find('[data-testid="restore-success-alert"]').exists()).toBe(true)

      // Store is cleanly replaced
      expect(store.eventTypes).toHaveLength(1)
      expect(store.eventTypes[0].id).toBe('restored-et-1')
      expect(store.taxonomyNodes).toHaveLength(1)
      expect(store.occurrences).toHaveLength(1)
      expect(store.dailyPointGoalValue).toBe(80)

      vi.unstubAllGlobals()
    })

    it('displays error alert when invalid or corrupt JSON is uploaded', async () => {
      const wrapper = mount(DataBackupSettingsCard)

      const file = new File(['{ invalid json: true '], 'corrupt.json', { type: 'application/json' })

      class MockFileReader {
        onload: ((e: any) => void) | null = null
        readAsText(_f: File) {
          setTimeout(() => {
            this.onload?.({ target: { result: '{ invalid json: true ' } })
          }, 0)
        }
      }
      vi.stubGlobal('FileReader', MockFileReader)

      const fileInput = wrapper.find<HTMLInputElement>('[data-testid="restore-file-input"]')
      Object.defineProperty(fileInput.element, 'files', {
        value: [file]
      })

      await fileInput.trigger('change')
      await new Promise(resolve => setTimeout(resolve, 10))
      await wrapper.vm.$nextTick()

      // No modal should be open
      expect(wrapper.findComponent(RestoreBackupModal).exists()).toBe(false)
      // Error alert shown
      const errorAlert = wrapper.find('[data-testid="restore-error-alert"]')
      expect(errorAlert.exists()).toBe(true)
      expect(errorAlert.text()).toContain('Invalid JSON file format')

      vi.unstubAllGlobals()
    })

    it('cancels restore when cancel button in modal is clicked', async () => {
      const wrapper = mount(DataBackupSettingsCard)

      const mockPayload: AppStatePayload = {
        version: 1,
        exportedAt: '2026-11-28T12:00:00.000Z',
        eventTypes: [],
        taxonomyNodes: [],
        occurrences: [],
        goals: [],
        settings: { theme: 'system' }
      }

      class MockFileReader {
        onload: ((e: any) => void) | null = null
        readAsText(_f: File) {
          setTimeout(() => {
            this.onload?.({ target: { result: JSON.stringify(mockPayload) } })
          }, 0)
        }
      }
      vi.stubGlobal('FileReader', MockFileReader)

      const fileInput = wrapper.find<HTMLInputElement>('[data-testid="restore-file-input"]')
      Object.defineProperty(fileInput.element, 'files', {
        value: [new File(['{}'], 'test.json')]
      })

      await fileInput.trigger('change')
      await new Promise(resolve => setTimeout(resolve, 10))
      await wrapper.vm.$nextTick()

      expect(wrapper.findComponent(RestoreBackupModal).exists()).toBe(true)

      // Click cancel
      await wrapper.findComponent(RestoreBackupModal).find('[data-testid="cancel-restore-btn"]').trigger('click')
      await wrapper.vm.$nextTick()

      expect(wrapper.findComponent(RestoreBackupModal).exists()).toBe(false)

      vi.unstubAllGlobals()
    })
  })
})
