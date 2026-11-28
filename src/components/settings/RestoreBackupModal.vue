<script setup lang="ts">
import { AlertTriangle, Database, X } from 'lucide-vue-next'
import type { ValidationSummary } from '@/utils/import'

defineProps<{
  summary: ValidationSummary
  filename?: string
}>()

const emit = defineEmits<{
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
    data-testid="restore-confirm-modal"
    role="dialog"
    aria-modal="true"
    aria-labelledby="restore-modal-title"
  >
    <div
      class="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden p-5 space-y-4"
    >
      <div class="flex items-start justify-between">
        <div class="flex items-center gap-2">
          <div class="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
            <AlertTriangle class="w-5 h-5" />
          </div>
          <div>
            <h3 id="restore-modal-title" class="text-sm font-bold text-slate-900 dark:text-slate-100">
              Restore Data Backup
            </h3>
            <p v-if="filename" class="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
              {{ filename }}
            </p>
          </div>
        </div>
        <button
          type="button"
          data-testid="close-restore-modal-btn"
          class="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          @click="emit('cancel')"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Replace-All Warning Box -->
      <div
        class="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-300 space-y-1"
        data-testid="restore-warning-box"
      >
        <span class="font-semibold block">⚠️ Warning: Clean Replace-All</span>
        <p>
          Restoring this backup will replace all current habits, categories, historical occurrences, and goals. This action cannot be undone.
        </p>
      </div>

      <!-- Preview Summary of Incoming Data -->
      <div class="space-y-2">
        <span class="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
          Found in backup to restore:
        </span>
        <div
          data-testid="restore-preview-summary"
          class="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-center"
        >
          <div class="space-y-0.5">
            <span
              data-testid="restore-event-types-count"
              class="block text-sm font-bold text-slate-800 dark:text-slate-100"
            >
              {{ summary.eventTypesCount }}
            </span>
            <span class="block text-[11px] text-slate-500 dark:text-slate-400">
              event types
            </span>
          </div>

          <div class="space-y-0.5 border-x border-slate-200 dark:border-slate-700/60">
            <span
              data-testid="restore-taxonomy-nodes-count"
              class="block text-sm font-bold text-slate-800 dark:text-slate-100"
            >
              {{ summary.taxonomyNodesCount }}
            </span>
            <span class="block text-[11px] text-slate-500 dark:text-slate-400">
              categories
            </span>
          </div>

          <div class="space-y-0.5">
            <span
              data-testid="restore-occurrences-count"
              class="block text-sm font-bold text-slate-800 dark:text-slate-100"
            >
              {{ summary.occurrencesCount }}
            </span>
            <span class="block text-[11px] text-slate-500 dark:text-slate-400">
              occurrences
            </span>
          </div>
        </div>
      </div>

      <!-- Actions -->
      <div class="flex items-center gap-2 pt-2">
        <button
          type="button"
          data-testid="cancel-restore-btn"
          class="flex-1 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          @click="emit('cancel')"
        >
          Cancel
        </button>
        <button
          type="button"
          data-testid="confirm-restore-btn"
          class="flex-1 py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center justify-center gap-1.5"
          @click="emit('confirm')"
        >
          <Database class="w-3.5 h-3.5" />
          <span>Confirm Replace</span>
        </button>
      </div>
    </div>
  </div>
</template>
