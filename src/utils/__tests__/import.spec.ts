import { describe, it, expect } from 'vitest'
import { validateBackupPayload, parseAndValidateBackupJson } from '../import'
import type { AppStatePayload } from '@/types/storage'

describe('import utilities', () => {
  const validPayload: AppStatePayload = {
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
        archived: false,
        createdAt: '2026-08-24T12:00:00.000Z',
        updatedAt: '2026-08-24T12:00:00.000Z'
      }
    ],
    taxonomyNodes: [
      {
        id: 'tn-1',
        name: 'Health',
        parentId: null,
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

  describe('validateBackupPayload', () => {
    it('accepts a valid AppStatePayload and returns success with summary stats', () => {
      const result = validateBackupPayload(validPayload)
      expect(result.valid).toBe(true)
      expect(result.error).toBeUndefined()
      expect(result.summary).toEqual({
        eventTypesCount: 1,
        taxonomyNodesCount: 1,
        occurrencesCount: 1,
        goalsCount: 1,
        recordCount: 4
      })
      expect(result.payload).toEqual(validPayload)
    })

    it('rejects null or non-object payloads', () => {
      expect(validateBackupPayload(null).valid).toBe(false)
      expect(validateBackupPayload(null).error).toContain('JSON object')
      expect(validateBackupPayload('string').valid).toBe(false)
      expect(validateBackupPayload([]).valid).toBe(false)
    })

    it('rejects unsupported or missing version', () => {
      const noVersion = { ...validPayload, version: undefined }
      const res1 = validateBackupPayload(noVersion)
      expect(res1.valid).toBe(false)
      expect(res1.error).toContain('version')

      const invalidVersion = { ...validPayload, version: 2 }
      const res2 = validateBackupPayload(invalidVersion)
      expect(res2.valid).toBe(false)
      expect(res2.error).toContain('Unsupported backup schema version')
    })

    it('rejects missing or non-array eventTypes, taxonomyNodes, occurrences, goals', () => {
      const badEventTypes = { ...validPayload, eventTypes: 'not-an-array' }
      expect(validateBackupPayload(badEventTypes).valid).toBe(false)
      expect(validateBackupPayload(badEventTypes).error).toContain('eventTypes')

      const badTaxonomyNodes = { ...validPayload, taxonomyNodes: null }
      expect(validateBackupPayload(badTaxonomyNodes).valid).toBe(false)
      expect(validateBackupPayload(badTaxonomyNodes).error).toContain('taxonomyNodes')

      const badOccurrences = { ...validPayload, occurrences: 123 }
      expect(validateBackupPayload(badOccurrences).valid).toBe(false)
      expect(validateBackupPayload(badOccurrences).error).toContain('occurrences')

      const badGoals = { ...validPayload, goals: {} }
      expect(validateBackupPayload(badGoals).valid).toBe(false)
      expect(validateBackupPayload(badGoals).error).toContain('goals')
    })

    it('rejects items in arrays with invalid structure (missing id or name)', () => {
      const corruptEventType = {
        ...validPayload,
        eventTypes: [{ id: '', name: 'Test' }]
      }
      expect(validateBackupPayload(corruptEventType).valid).toBe(false)
      expect(validateBackupPayload(corruptEventType).error).toContain('Invalid event type')

      const corruptOccurrence = {
        ...validPayload,
        occurrences: [{ id: 'o-1', eventTypeId: 'et-1' }] // missing snapshot
      }
      expect(validateBackupPayload(corruptOccurrence).valid).toBe(false)
      expect(validateBackupPayload(corruptOccurrence).error).toContain('Invalid occurrence')
    })
  })

  describe('parseAndValidateBackupJson', () => {
    it('parses valid JSON string and validates payload', () => {
      const jsonStr = JSON.stringify(validPayload)
      const result = parseAndValidateBackupJson(jsonStr)
      expect(result.valid).toBe(true)
      expect(result.payload).toBeDefined()
      expect(result.summary?.recordCount).toBe(4)
    })

    it('returns friendly error for malformed / unparseable JSON', () => {
      const result = parseAndValidateBackupJson('{ corrupt json: 123 ')
      expect(result.valid).toBe(false)
      expect(result.error).toContain('Invalid JSON file format')
    })

    it('handles empty string gracefully', () => {
      const result = parseAndValidateBackupJson('')
      expect(result.valid).toBe(false)
      expect(result.error).toContain('Empty file')
    })
  })
})
