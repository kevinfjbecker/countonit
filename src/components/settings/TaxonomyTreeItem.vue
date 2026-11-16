<script setup lang="ts">
import { computed } from 'vue'
import { Folder, Plus, Pencil, Trash2 } from 'lucide-vue-next'
import type { TaxonomyTreeNode } from '@/utils/taxonomy'
import type { EventType, TaxonomyNode } from '@/types/domain'
import { getColorConfig } from '@/utils/colors'

interface Props {
  node: TaxonomyTreeNode
  eventTypes?: EventType[]
}

const props = withDefaults(defineProps<Props>(), {
  eventTypes: () => []
})

const emit = defineEmits<{
  (e: 'add-child', node: TaxonomyNode): void
  (e: 'edit', node: TaxonomyNode): void
  (e: 'delete', node: TaxonomyNode): void
}>()

const linkedEventTypes = computed(() => {
  return props.eventTypes.filter(e => e.taxonomyNodeId === props.node.id)
})

const colorConfig = computed(() => {
  return getColorConfig(props.node.color)
})

// Indentation calculation based on depth
const paddingLeftStyle = computed(() => {
  return {
    paddingLeft: `${Math.min(props.node.depth * 1.25 + 0.75, 5)}rem`
  }
})
</script>

<template>
  <div :data-testid="`taxonomy-tree-item-${node.id}`" class="space-y-1">
    <div
      class="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors group"
      :style="paddingLeftStyle"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <!-- Folder Icon with Node Color -->
        <div
          :class="[
            'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-white',
            colorConfig.bgClass
          ]"
        >
          <Folder class="w-3.5 h-3.5" />
        </div>

        <!-- Node Name & Depth Trail -->
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {{ node.name }}
            </span>

            <!-- Linked Event Types Count Badge -->
            <span
              v-if="linkedEventTypes.length > 0"
              class="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0"
            >
              {{ linkedEventTypes.length }} {{ linkedEventTypes.length === 1 ? 'event' : 'events' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="flex items-center gap-1 shrink-0">
        <button
          type="button"
          :data-testid="`add-child-node-btn-${node.id}`"
          aria-label="Add child node"
          title="Add child node"
          class="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          @click="emit('add-child', node)"
        >
          <Plus class="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          :data-testid="`edit-node-btn-${node.id}`"
          aria-label="Edit node"
          title="Edit node"
          class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          @click="emit('edit', node)"
        >
          <Pencil class="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          :data-testid="`delete-node-btn-${node.id}`"
          aria-label="Delete node"
          title="Delete node"
          class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
          @click="emit('delete', node)"
        >
          <Trash2 class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    <!-- Recursive rendering for children -->
    <template v-if="node.children && node.children.length > 0">
      <TaxonomyTreeItem
        v-for="child in node.children"
        :key="child.id"
        :node="child"
        :event-types="eventTypes"
        @add-child="emit('add-child', $event)"
        @edit="emit('edit', $event)"
        @delete="emit('delete', $event)"
      />
    </template>
  </div>
</template>
