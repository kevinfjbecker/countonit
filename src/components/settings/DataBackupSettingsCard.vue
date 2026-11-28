<script setup lang="ts">
import { computed, ref } from 'vue'
import { Download, Upload, Check, Database, AlertCircle } from 'lucide-vue-next'
import { useTrackerStore } from '@/stores/tracker'
import {
  calculateBackupStats,
  generateBackupFilename,
  triggerJsonDownload
} from '@/utils/export'
import { parseAndValidateBackupJson, type ImportValidationResult } from '@/utils/import'
import RestoreBackupModal from './RestoreBackupModal.vue'

const store = useTrackerStore()

const currentPayload = computed(() => store.exportState())
const stats = computed(() => calculateBackupStats(currentPayload.value))

const isExporting = ref(false)
const showSuccessIndicator = ref(false)
let successTimeout: ReturnType<typeof setTimeout> | null = null

// Restore / Import state
const fileInputRef = ref<HTMLInputElement | null>(null)
const pendingValidationResult = ref<ImportValidationResult | null>(null)
const selectedFilename = ref<string>('')
const errorMessage = ref<string | null>(null)
const restoreSuccess = ref(false)
let restoreSuccessTimeout: ReturnType<typeof setTimeout> | null = null

function handleExport() {
  isExporting.value = true
  try {
    const filename = generateBackupFilename()
    triggerJsonDownload(currentPayload.value, filename)

    showSuccessIndicator.value = true
    if (successTimeout) clearTimeout(successTimeout)
    successTimeout = setTimeout(() => {
      showSuccessIndicator.value = false
    }, 2500)
  } finally {
    isExporting.value = false
  }
}

function triggerFileInput() {
  errorMessage.value = null
  fileInputRef.value?.click()
}

function onFileSelected(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  selectedFilename.value = file.name
  errorMessage.value = null

  const reader = new FileReader()
  reader.onload = (e) => {
    const content = e.target?.result as string
    const result = parseAndValidateBackupJson(content)
    if (!result.valid) {
      errorMessage.value = result.error || 'Failed to validate backup file.'
      pendingValidationResult.value = null
    } else {
      pendingValidationResult.value = result
    }
    // Reset file input value so re-selecting same file fires change event
    if (fileInputRef.value) {
      fileInputRef.value.value = ''
    }
  }

  reader.onerror = () => {
    errorMessage.value = 'Failed to read the selected file.'
    pendingValidationResult.value = null
    if (fileInputRef.value) {
      fileInputRef.value.value = ''
    }
  }

  reader.readAsText(file)
}

async function handleConfirmRestore() {
  if (!pendingValidationResult.value?.payload) return

  try {
    await store.importState(pendingValidationResult.value.payload)
    pendingValidationResult.value = null
    errorMessage.value = null
    restoreSuccess.value = true

    if (restoreSuccessTimeout) clearTimeout(restoreSuccessTimeout)
    restoreSuccessTimeout = setTimeout(() => {
      restoreSuccess.value = false
    }, 3000)
  } catch (err: any) {
    errorMessage.value = err?.message || 'Error occurred while restoring state.'
    pendingValidationResult.value = null
  }
}

function handleCancelRestore() {
  pendingValidationResult.value = null
}
</script>

<template>
  <section
    data-testid="data-backup-card"
    class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-4"
  >
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <Database class="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        <h2 class="text-base font-bold text-slate-800 dark:text-slate-200">
          Data Backup &amp; Export
        </h2>
      </div>

      <span
        data-testid="backup-file-size"
        class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
      >
        ~{{ stats.formattedSize }}
      </span>
    </div>

    <p class="text-xs text-slate-500 dark:text-slate-400">
      Export an offline JSON backup or restore a previous backup via clean replace-all. All data stays local to your device.
    </p>

    <!-- Error Alert -->
    <div
      v-if="errorMessage"
      data-testid="restore-error-alert"
      class="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs"
    >
      <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
      <div class="flex-1">
        <span class="font-semibold block">Restore Error</span>
        <span>{{ errorMessage }}</span>
      </div>
      <button
        type="button"
        class="text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
        @click="errorMessage = null"
      >
        Dismiss
      </button>
    </div>

    <!-- Success Alert -->
    <div
      v-if="restoreSuccess"
      data-testid="restore-success-alert"
      class="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs"
    >
      <Check class="w-4 h-4 shrink-0" />
      <span class="font-semibold">Data restored successfully! Local state has been updated.</span>
    </div>

    <!-- Record Count Summary -->
    <div
      data-testid="backup-summary"
      class="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-center"
    >
      <div class="space-y-0.5">
        <span
          data-testid="summary-event-types-count"
          class="block text-sm font-bold text-slate-800 dark:text-slate-100"
        >
          {{ stats.eventTypesCount }}
        </span>
        <span class="block text-[11px] text-slate-500 dark:text-slate-400">
          event types
        </span>
      </div>

      <div class="space-y-0.5 border-x border-slate-200 dark:border-slate-700/60">
        <span
          data-testid="summary-categories-count"
          class="block text-sm font-bold text-slate-800 dark:text-slate-100"
        >
          {{ stats.taxonomyNodesCount }}
        </span>
        <span class="block text-[11px] text-slate-500 dark:text-slate-400">
          categories
        </span>
      </div>

      <div class="space-y-0.5">
        <span
          data-testid="summary-occurrences-count"
          class="block text-sm font-bold text-slate-800 dark:text-slate-100"
        >
          {{ stats.occurrencesCount }}
        </span>
        <span class="block text-[11px] text-slate-500 dark:text-slate-400">
          occurrences
        </span>
      </div>
    </div>

    <!-- Actions (Export & Restore) -->
    <div class="flex flex-col sm:flex-row gap-2">
      <!-- Export Action Button -->
      <button
        type="button"
        data-testid="export-backup-btn"
        :disabled="isExporting"
        class="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-semibold text-xs shadow-2xs transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
        :class="
          showSuccessIndicator
            ? 'bg-emerald-700 text-white'
            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
        "
        @click="handleExport"
      >
        <component
          :is="showSuccessIndicator ? Check : Download"
          class="w-4 h-4 transition-transform"
        />
        <span>
          {{ showSuccessIndicator ? 'Export Downloaded!' : 'Export Backup JSON' }}
        </span>
      </button>

      <!-- Restore Action Button -->
      <button
        type="button"
        data-testid="restore-backup-btn"
        class="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-semibold text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
        @click="triggerFileInput"
      >
        <Upload class="w-4 h-4 text-slate-500 dark:text-slate-400" />
        <span>Restore Backup</span>
      </button>

      <!-- Hidden File Input -->
      <input
        ref="fileInputRef"
        type="file"
        data-testid="restore-file-input"
        accept=".json,application/json"
        class="hidden"
        @change="onFileSelected"
      />
    </div>

    <!-- Restore Confirmation Dialog -->
    <RestoreBackupModal
      v-if="pendingValidationResult && pendingValidationResult.summary"
      :summary="pendingValidationResult.summary"
      :filename="selectedFilename"
      @confirm="handleConfirmRestore"
      @cancel="handleCancelRestore"
    />
  </section>
</template>
