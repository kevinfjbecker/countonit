<script setup lang="ts">
import { computed } from 'vue'
import * as icons from 'lucide-vue-next'
import { Activity, Pencil, Target, ArrowUp, ArrowDown, RotateCcw } from 'lucide-vue-next'
import type { EventType } from '@/types/domain'

interface Props {
  eventType: EventType
  taxonomyPath?: string
  reorderable?: boolean
  canMoveUp?: boolean
  canMoveDown?: boolean
  isArchived?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  taxonomyPath: '',
  reorderable: false,
  canMoveUp: true,
  canMoveDown: true,
  isArchived: false
})

const emit = defineEmits<{
  (e: 'edit', eventType: EventType): void
  (e: 'move-up', eventTypeId: string): void
  (e: 'move-down', eventTypeId: string): void
  (e: 'unarchive', eventTypeId: string): void
}>()

import { getColorConfig } from '@/utils/colors'

const iconComponent = computed(() => {
  const iconName = props.eventType.icon
  if (iconName && iconName in icons) {
    return (icons as Record<string, any>)[iconName]
  }
  return Activity
})

const colorConfig = computed(() => {
  return getColorConfig(props.eventType.colorBadge)
})

const formattedPoints = computed(() => {
  const pts = props.eventType.basePoints
  if (pts > 0) return `+${pts} pts`
  return `${pts} pts`
})
</script>

<template>
  <div
    class="flex items-center justify-between p-3.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-2xs hover:shadow-xs transition-shadow"
  >
    <!-- Left: Icon & Details -->
    <div class="flex items-center gap-3 min-w-0">
      <div
        :class="[
          'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
          colorConfig.iconBg
        ]"
      >
        <component :is="iconComponent" class="w-5 h-5" />
      </div>

      <div class="min-w-0 space-y-0.5">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
            {{ eventType.name }}
          </span>
          <span
            :class="[
              'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border tracking-tight',
              colorConfig.pointBadge
            ]"
          >
            {{ formattedPoints }}
          </span>
        </div>

        <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
          <span class="font-medium">Unit: {{ eventType.defaultIncrement ?? 1 }} {{ eventType.defaultUnit }}</span>
          
          <span v-if="eventType.targetFrequency" data-testid="target-frequency-badge" class="flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400">
            • <Target class="w-3 h-3 inline" /> {{ eventType.targetFrequency }}x / day
          </span>

          <span v-if="taxonomyPath" class="truncate">
            • {{ taxonomyPath }}
          </span>
        </div>
      </div>
    </div>

    <!-- Right: Actions -->
    <div class="flex items-center gap-1 shrink-0 ml-3">
      <!-- Reorder Move Up / Move Down buttons -->
      <template v-if="reorderable && !isArchived">
        <button
          type="button"
          data-testid="move-up-event-type-btn"
          :aria-label="`Move ${eventType.name} up`"
          :disabled="!canMoveUp"
          :class="[
            'p-1.5 rounded-xl transition-colors',
            !canMoveUp
              ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed opacity-40'
              : 'text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
          ]"
          @click="emit('move-up', eventType.id)"
        >
          <ArrowUp class="w-4 h-4" />
        </button>

        <button
          type="button"
          data-testid="move-down-event-type-btn"
          :aria-label="`Move ${eventType.name} down`"
          :disabled="!canMoveDown"
          :class="[
            'p-1.5 rounded-xl transition-colors',
            !canMoveDown
              ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed opacity-40'
              : 'text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
          ]"
          @click="emit('move-down', eventType.id)"
        >
          <ArrowDown class="w-4 h-4" />
        </button>
      </template>

      <!-- Edit Action (when not archived) -->
      <button
        v-if="!isArchived"
        type="button"
        data-testid="edit-event-type-btn"
        :aria-label="`Edit ${eventType.name}`"
        class="p-2 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
        @click="emit('edit', eventType)"
      >
        <Pencil class="w-4 h-4" />
      </button>

      <!-- Unarchive / Restore Action (when archived) -->
      <button
        v-if="isArchived"
        type="button"
        data-testid="unarchive-event-type-btn"
        :aria-label="`Restore ${eventType.name}`"
        class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold border border-emerald-200 dark:border-emerald-800/60 transition-colors cursor-pointer"
        @click="emit('unarchive', eventType.id)"
      >
        <RotateCcw class="w-3.5 h-3.5" />
        <span>Restore</span>
      </button>
    </div>
  </div>
</template>
