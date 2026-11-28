import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import DataBackupSettingsCard from '../DataBackupSettingsCard.vue'
import { useTrackerStore } from '@/stores/tracker'
import { InMemoryStorageAdapter } from '@/storage/InMemoryStorageAdapter'
import * as exportUtils from '@/utils/export'

describe('DataBackupSettingsCard', () => {
  let store: ReturnType<typeof useTrackerStore>
  let storage: InMemoryStorageAdapter

  beforeEach(async () => {
    setActivePinia(createPinia())
    storage = new InMemoryStorageAdapter()
    store = useTrackerStore()
    await store.initialize(storage)
  })

  it('renders backup export card with record count and size summary', () => {
    const wrapper = mount(DataBackupSettingsCard)

    expect(wrapper.find('[data-testid="data-backup-card"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Data Backup & Export')
    expect(wrapper.find('[data-testid="export-backup-btn"]').exists()).toBe(true)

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
})
