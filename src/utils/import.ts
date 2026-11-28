import type { AppStatePayload } from '@/types/storage'

export interface ValidationSummary {
  eventTypesCount: number
  taxonomyNodesCount: number
  occurrencesCount: number
  goalsCount: number
  recordCount: number
}

export interface ImportValidationResult {
  valid: boolean
  error?: string
  summary?: ValidationSummary
  payload?: AppStatePayload
}

/**
 * Validates the schema and structure of an imported AppStatePayload.
 */
export function validateBackupPayload(data: any): ImportValidationResult {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return {
      valid: false,
      error: 'Invalid backup file: Payload must be a JSON object.'
    }
  }

  if (data.version === undefined) {
    return {
      valid: false,
      error: 'Invalid backup format: missing schema version.'
    }
  }

  if (data.version !== 1) {
    return {
      valid: false,
      error: `Unsupported backup schema version: ${data.version}. Expected version 1.`
    }
  }

  if (!Array.isArray(data.eventTypes)) {
    return {
      valid: false,
      error: 'Invalid backup format: "eventTypes" must be an array.'
    }
  }

  if (!Array.isArray(data.taxonomyNodes)) {
    return {
      valid: false,
      error: 'Invalid backup format: "taxonomyNodes" must be an array.'
    }
  }

  if (!Array.isArray(data.occurrences)) {
    return {
      valid: false,
      error: 'Invalid backup format: "occurrences" must be an array.'
    }
  }

  if (!Array.isArray(data.goals)) {
    return {
      valid: false,
      error: 'Invalid backup format: "goals" must be an array.'
    }
  }

  // Validate item integrity in collections
  for (const item of data.eventTypes) {
    if (!item || typeof item !== 'object' || !item.id || !item.name) {
      return {
        valid: false,
        error: 'Invalid event type found in backup: item missing required id or name.'
      }
    }
  }

  for (const item of data.taxonomyNodes) {
    if (!item || typeof item !== 'object' || !item.id || !item.name) {
      return {
        valid: false,
        error: 'Invalid taxonomy node found in backup: item missing required id or name.'
      }
    }
  }

  for (const item of data.occurrences) {
    if (
      !item ||
      typeof item !== 'object' ||
      !item.id ||
      !item.eventTypeId ||
      !item.snapshot ||
      typeof item.snapshot !== 'object'
    ) {
      return {
        valid: false,
        error: 'Invalid occurrence found in backup: item missing id, eventTypeId, or snapshot.'
      }
    }
  }

  for (const item of data.goals) {
    if (!item || typeof item !== 'object' || !item.id || !item.type) {
      return {
        valid: false,
        error: 'Invalid goal found in backup: item missing id or type.'
      }
    }
  }

  const eventTypesCount = data.eventTypes.length
  const taxonomyNodesCount = data.taxonomyNodes.length
  const occurrencesCount = data.occurrences.length
  const goalsCount = data.goals.length
  const recordCount = eventTypesCount + taxonomyNodesCount + occurrencesCount + goalsCount

  return {
    valid: true,
    summary: {
      eventTypesCount,
      taxonomyNodesCount,
      occurrencesCount,
      goalsCount,
      recordCount
    },
    payload: data as AppStatePayload
  }
}

/**
 * Parses raw JSON string and performs schema validation.
 */
export function parseAndValidateBackupJson(rawJson: string): ImportValidationResult {
  if (!rawJson || !rawJson.trim()) {
    return {
      valid: false,
      error: 'Empty file: Please select a valid JSON backup file.'
    }
  }

  let parsed: any
  try {
    parsed = JSON.parse(rawJson)
  } catch (err: any) {
    return {
      valid: false,
      error: `Invalid JSON file format: ${err?.message || 'Syntax error'}`
    }
  }

  return validateBackupPayload(parsed)
}
