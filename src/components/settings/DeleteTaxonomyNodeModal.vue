<script setup lang="ts">
import { computed } from 'vue'
import { AlertTriangle } from 'lucide-vue-next'
import type { TaxonomyNode, EventType } from '@/types/domain'

interface Props {
  modelValue: boolean
  node: TaxonomyNode | null
  allNodes?: TaxonomyNode[]
  allEventTypes?: EventType[]
}

const props = withDefaults(defineProps<Props>(), {
  allNodes: () => [],
  allEventTypes: () => []
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'confirm', nodeId: string): void
}>()

const childNodesCount = computed(() => {
  if (!props.node) return 0
  return props.allNodes.filter(n => n.parentId === props.node?.id).length
})

const linkedEventTypesCount = computed(() => {
  if (!props.node) return 0
  return props.allEventTypes.filter(e => e.taxonomyNodeId === props.node?.id).length
})

const hasCascadeImpact = computed(() => {
  return childNodesCount.value > 0 || linkedEventTypesCount.value > 0
})

function handleClose() {
  emit('update:modelValue', false)
}

function handleConfirm() {
  if (props.node) {
    emit('confirm', props.node.id)
    emit('update:modelValue', false)
  }
}
</script>

<template>
  <div
    v-if="modelValue && node"
    data-testid="delete-taxonomy-modal"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn"
    role="dialog"
    aria-modal="true"
    aria-labelledby="delete-taxonomy-modal-title"
  >
    <div
      class="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4"
    >
      <div class="flex items-start gap-3">
        <div
          class="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0"
        >
          <AlertTriangle class="w-5 h-5" />
        </div>
        <div class="space-y-1 flex-1">
          <h2 id="delete-taxonomy-modal-title" class="text-sm font-bold text-slate-900 dark:text-slate-100">
            Delete Taxonomy Node?
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Are you sure you want to delete "<span class="font-medium text-slate-700 dark:text-slate-300">{{ node.name }}</span>"?
          </p>
        </div>
      </div>

      <!-- Cascade impact warning box if children or linked event types exist -->
      <div
        v-if="hasCascadeImpact"
        data-testid="cascade-warning"
        class="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200 space-y-1.5"
      >
        <p class="font-semibold text-amber-900 dark:text-amber-100">
          Impact Notice:
        </p>
        <ul class="list-disc list-inside space-y-0.5 text-[11px] leading-relaxed">
          <li v-if="childNodesCount > 0">
            {{ childNodesCount }} child {{ childNodesCount === 1 ? 'node' : 'nodes' }} will be reparented to the root level.
          </li>
          <li v-if="linkedEventTypesCount > 0">
            {{ linkedEventTypesCount }} linked event {{ linkedEventTypesCount === 1 ? 'type' : 'types' }} will become unassigned.
          </li>
        </ul>
      </div>

      <div class="flex items-center justify-end gap-2.5 pt-2">
        <button
          type="button"
          data-testid="cancel-delete-taxonomy-btn"
          class="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          @click="handleClose"
        >
          Cancel
        </button>
        <button
          type="button"
          data-testid="confirm-delete-taxonomy-btn"
          class="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition-colors cursor-pointer"
          @click="handleConfirm"
        >
          Delete Node
        </button>
      </div>
    </div>
  </div>
</template>
