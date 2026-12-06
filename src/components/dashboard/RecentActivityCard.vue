<script setup lang="ts">
import { computed } from 'vue'
import * as LucideIcons from 'lucide-vue-next'
import { Clock, Trash2, Activity } from 'lucide-vue-next'
import { useTrackerStore } from '@/stores/tracker'
import { formatUnitQuantity } from '@/utils/formatters'
import { COLOR_CONFIGS } from '@/utils/colors'
import type { Occurrence } from '@/types/domain'

const store = useTrackerStore()

const recentOccurrences = computed<Occurrence[]>(() => {
  return [...store.todayOccurrences].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  )
})

function resolveIcon(eventTypeId: string) {
  const et = store.eventTypes.find(e => e.id === eventTypeId)
  if (!et?.icon) return Activity
  const icon = (LucideIcons as Record<string, unknown>)[et.icon]
  return (icon as typeof Activity) || Activity
}

function resolveBadgeClass(eventTypeId: string): string {
  const et = store.eventTypes.find(e => e.id === eventTypeId)
  return COLOR_CONFIGS[et?.colorBadge ?? 'slate'].iconBg
}

function formatTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  })
}

async function handleDelete(occurrenceId: string) {
  await store.deleteOccurrence(occurrenceId)
}
</script>

<template>
  <section
    data-testid="recent-activity-card"
    class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
    aria-labelledby="recent-activity-heading"
  >
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
          <Clock class="w-4 h-4" />
        </div>
        <div>
          <h2 id="recent-activity-heading" class="text-base font-bold text-slate-900 dark:text-slate-100 leading-tight">
            Recent Activity
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Today's logged occurrences
          </p>
        </div>
      </div>

      <span
        v-if="recentOccurrences.length > 0"
        class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
      >
        {{ recentOccurrences.length }}
      </span>
    </div>

    <!-- Empty State -->
    <div
      v-if="recentOccurrences.length === 0"
      data-testid="recent-activity-empty"
      class="flex flex-col items-center justify-center py-6 text-center space-y-1.5"
    >
      <Activity class="w-6 h-6 text-slate-300 dark:text-slate-600" aria-hidden="true" />
      <p class="text-sm font-medium text-slate-600 dark:text-slate-400">
        No activity logged today
      </p>
      <p class="text-xs text-slate-400 dark:text-slate-500">
        Tap an event on the Quick Log tab to get started.
      </p>
    </div>

    <!-- Reverse-chronological list -->
    <ul v-else class="divide-y divide-slate-100 dark:divide-slate-800/80">
      <li
        v-for="occ in recentOccurrences"
        :key="occ.id"
        data-testid="recent-activity-item"
        class="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            :class="resolveBadgeClass(occ.eventTypeId)"
          >
            <component :is="resolveIcon(occ.eventTypeId)" class="w-4 h-4" aria-hidden="true" />
          </div>

          <div class="min-w-0">
            <p class="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {{ occ.snapshot.eventTypeName }}
              <span v-if="occ.subtypeName" class="text-xs font-normal text-slate-500 dark:text-slate-400">
                ({{ occ.subtypeName }})
              </span>
            </p>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              {{ formatTime(occ.timestamp) }} · {{ formatUnitQuantity(occ.quantity, occ.snapshot.unit) }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <span
            class="text-xs font-bold px-2 py-0.5 rounded-full"
            :class="
              occ.snapshot.calculatedPoints >= 0
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
            "
          >
            {{ occ.snapshot.calculatedPoints >= 0 ? `+${occ.snapshot.calculatedPoints}` : occ.snapshot.calculatedPoints }}
          </span>

          <button
            type="button"
            data-testid="recent-activity-delete-btn"
            :aria-label="`Delete ${occ.snapshot.eventTypeName}`"
            class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-rose-500"
            @click="handleDelete(occ.id)"
          >
            <Trash2 class="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>
