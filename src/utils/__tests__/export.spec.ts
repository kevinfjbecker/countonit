import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  generateBackupFilename,
  formatBytes,
  calculateBackupStats,
  triggerJsonDownload
} from '../export'
import type { AppStatePayload } from '@/types/storage'

describe('export utilities', () => {
  describe('generateBackupFilename', () => {
    it('generates filename with local date format countonit-backup-YYYY-MM-DD.json', () => {
      const fixedDate = new Date(2026, 7, 24, 15, 30) // Aug 24, 2026
      const filename = generateBackupFilename(fixedDate)
      expect(filename).toBe('countonit-backup-2026-08-24.json')
    })
  })

  describe('formatBytes', () => {
    it('formats bytes correctly for 0, small bytes, and KB', () => {
      expect(formatBytes(0)).toBe('0 B')
      expect(formatBytes(512)).toBe('512 B')
      expect(formatBytes(1024)).toBe('1.0 KB')
      expect(formatBytes(2560)).toBe('2.5 KB')
      expect(formatBytes(1048576)).toBe('1.0 MB')
    })
  })

  describe('calculateBackupStats', () => {
    it('calculates total records and payload size in bytes', () => {
      const mockPayload: AppStatePayload = {
        version: 1,
        exportedAt: '2026-08-24T12:00:00.000Z',
        eventTypes: [
          {
            id: 'et-1',
            name: 'Water',
            icon: 'droplet',
            colorBadge: 'sky',
            basePoints: 5,
            defaultUnit: 'glass',
            defaultIncrement: 1,
            createdAt: '2026-08-24T12:00:00.000Z',
            updatedAt: '2026-08-24T12:00:00.000Z'
          }
        ],
        taxonomyNodes: [
          {
            id: 'tn-1',
            name: 'Health',
            createdAt: '2026-08-24T12:00:00.000Z',
            updatedAt: '2026-08-24T12:00:00.000Z'
          }
        ],
        occurrences: [
          {
            id: 'occ-1',
            eventTypeId: 'et-1',
            timestamp: '2026-08-24T12:00:00.000Z',
            quantity: 1,
            snapshot: {
              eventTypeName: 'Water',
              unit: 'glass',
              basePoints: 5,
              calculatedPoints: 5
            },
            createdAt: '2026-08-24T12:00:00.000Z'
          }
        ],
        goals: [
          {
            id: 'goal-1',
            type: 'daily_points',
            targetValue: 50,
            celebrationEnabled: true,
            createdAt: '2026-08-24T12:00:00.000Z',
            updatedAt: '2026-08-24T12:00:00.000Z'
          }
        ],
        settings: {
          theme: 'system'
        }
      }

      const stats = calculateBackupStats(mockPayload)
      // 1 eventType + 1 taxonomyNode + 1 occurrence + 1 goal = 4 records
      expect(stats.recordCount).toBe(4)
      expect(stats.eventTypesCount).toBe(1)
      expect(stats.taxonomyNodesCount).toBe(1)
      expect(stats.occurrencesCount).toBe(1)
      expect(stats.goalsCount).toBe(1)

      const expectedJson = JSON.stringify(mockPayload, null, 2)
      const expectedSize = new Blob([expectedJson]).size
      expect(stats.estimatedBytes).toBe(expectedSize)
      expect(stats.formattedSize).toBe(formatBytes(expectedSize))
    })
  })

  describe('triggerJsonDownload', () => {
    let originalCreateObjectURL: typeof URL.createObjectURL
    let originalRevokeObjectURL: typeof URL.revokeObjectURL

    beforeEach(() => {
      originalCreateObjectURL = URL.createObjectURL
      originalRevokeObjectURL = URL.revokeObjectURL
      URL.createObjectURL = vi.fn().mockReturnValue('blob:http://localhost/test-uuid')
      URL.revokeObjectURL = vi.fn()
    })

    afterEach(() => {
      URL.createObjectURL = originalCreateObjectURL
      URL.revokeObjectURL = originalRevokeObjectURL
    })

    it('creates an anchor, sets href and download attributes, clicks it, and revokes URL', () => {
      const clickSpy = vi.fn()
      const createElementSpy = vi.spyOn(document, 'createElement').mockReturnValue({
        set href(_val: string) {},
        set download(_val: string) {},
        click: clickSpy
      } as unknown as HTMLAnchorElement)

      const appendChildSpy = vi.spyOn(document.body, 'appendChild').mockImplementation(() => null as any)
      const removeChildSpy = vi.spyOn(document.body, 'removeChild').mockImplementation(() => null as any)

      triggerJsonDownload({ version: 1, exportedAt: '2026-08-24' } as any, 'countonit-backup-2026-08-24.json')

      expect(createElementSpy).toHaveBeenCalledWith('a')
      expect(URL.createObjectURL).toHaveBeenCalled()
      expect(clickSpy).toHaveBeenCalled()
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/test-uuid')

      createElementSpy.mockRestore()
      appendChildSpy.mockRestore()
      removeChildSpy.mockRestore()
    })
  })
})
