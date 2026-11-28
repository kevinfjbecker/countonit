import type { AppStatePayload } from '@/types/storage'

export interface BackupStats {
  recordCount: number
  eventTypesCount: number
  taxonomyNodesCount: number
  occurrencesCount: number
  goalsCount: number
  estimatedBytes: number
  formattedSize: string
}

/**
 * Generates standard backup filename format: countonit-backup-YYYY-MM-DD.json
 * in the user's local timezone.
 */
export function generateBackupFilename(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `countonit-backup-${year}-${month}-${day}.json`
}

/**
 * Format bytes into human-readable string (e.g. 512 B, 2.5 KB, 1.2 MB).
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  if (i === 0) return `${bytes} B`
  const value = (bytes / Math.pow(k, i)).toFixed(1)
  return `${value} ${sizes[i]}`
}

/**
 * Calculates aggregate record counts and serialized byte size of an AppStatePayload.
 */
export function calculateBackupStats(payload: AppStatePayload): BackupStats {
  const eventTypesCount = payload.eventTypes?.length ?? 0
  const taxonomyNodesCount = payload.taxonomyNodes?.length ?? 0
  const occurrencesCount = payload.occurrences?.length ?? 0
  const goalsCount = payload.goals?.length ?? 0

  const recordCount = eventTypesCount + taxonomyNodesCount + occurrencesCount + goalsCount

  const jsonString = JSON.stringify(payload, null, 2)
  const estimatedBytes = typeof Blob !== 'undefined'
    ? new Blob([jsonString]).size
    : Buffer.byteLength(jsonString, 'utf8')

  return {
    recordCount,
    eventTypesCount,
    taxonomyNodesCount,
    occurrencesCount,
    goalsCount,
    estimatedBytes,
    formattedSize: formatBytes(estimatedBytes)
  }
}

/**
 * Prompts browser download of an AppStatePayload as a formatted JSON file.
 */
export function triggerJsonDownload(payload: AppStatePayload, filename?: string): void {
  const outputFilename = filename || generateBackupFilename()
  const jsonContent = JSON.stringify(payload, null, 2)
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = outputFilename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
