<script setup lang="ts">
import { computed, ref } from 'vue'
import { Download, Check, Database } from 'lucide-vue-next'
import { useTrackerStore } from '@/stores/tracker'
import {
  calculateBackupStats,
  generateBackupFilename,
  triggerJsonDownload
} from '@/utils/export'

const store = useTrackerStore()

const currentPayload = computed(() => store.exportState())
const stats = computed(() => calculateBackupStats(currentPayload.value))

const isExporting = ref(false)
const showSuccessIndicator = ref(false)
let successTimeout: ReturnType<typeof setTimeout> | null = null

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
      Download an offline JSON backup of your habits, taxonomies, logs, and goals. All data stays local to your device.
    </p>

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

    <!-- Export Action Button -->
    <button
      type="button"
      data-testid="export-backup-btn"
      :disabled="isExporting"
      class="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl font-semibold text-xs shadow-2xs transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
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
  </section>
</template>
