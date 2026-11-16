<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { X, Check } from 'lucide-vue-next'
import type { TaxonomyNode, ColorBadge, CreateTaxonomyNodeDto, UpdateTaxonomyNodeDto } from '@/types/domain'
import { getTaxonomyPathOptions, getDescendantNodeIds } from '@/utils/taxonomy'

interface Props {
  modelValue: boolean
  mode?: 'create' | 'edit'
  nodeToEdit?: TaxonomyNode | null
  parentContextNode?: TaxonomyNode | null
  taxonomyNodes?: TaxonomyNode[]
}

const props = withDefaults(defineProps<Props>(), {
  mode: 'create',
  nodeToEdit: null,
  parentContextNode: null,
  taxonomyNodes: () => []
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'save', payload: CreateTaxonomyNodeDto | UpdateTaxonomyNodeDto): void
}>()

const COLOR_OPTIONS: { value: ColorBadge; label: string; bg: string }[] = [
  { value: 'emerald', label: 'Emerald', bg: 'bg-emerald-500' },
  { value: 'amber', label: 'Amber', bg: 'bg-amber-500' },
  { value: 'sky', label: 'Sky', bg: 'bg-sky-500' },
  { value: 'rose', label: 'Rose', bg: 'bg-rose-500' },
  { value: 'violet', label: 'Violet', bg: 'bg-violet-500' },
  { value: 'indigo', label: 'Indigo', bg: 'bg-indigo-500' },
  { value: 'slate', label: 'Slate', bg: 'bg-slate-500' }
]

const name = ref('')
const parentId = ref<string | null>(null)
const selectedColor = ref<ColorBadge | null>(null)
const errorMessage = ref('')

// Compute candidate parent options excluding self and all descendants (cycle prevention)
const parentOptions = computed(() => {
  let eligibleNodes = props.taxonomyNodes

  if (props.mode === 'edit' && props.nodeToEdit) {
    const forbiddenIds = new Set<string>([
      props.nodeToEdit.id,
      ...getDescendantNodeIds(props.taxonomyNodes, props.nodeToEdit.id)
    ])
    eligibleNodes = props.taxonomyNodes.filter(n => !forbiddenIds.has(n.id))
  }

  return getTaxonomyPathOptions(eligibleNodes, ' / ')
})

watch(
  () => props.modelValue,
  isOpen => {
    if (isOpen) {
      errorMessage.value = ''
      if (props.mode === 'edit' && props.nodeToEdit) {
        name.value = props.nodeToEdit.name
        parentId.value = props.nodeToEdit.parentId ?? null
        selectedColor.value = props.nodeToEdit.color ?? null
      } else {
        name.value = ''
        parentId.value = props.parentContextNode ? props.parentContextNode.id : null
        selectedColor.value = null
      }
    }
  },
  { immediate: true }
)

function handleClose() {
  emit('update:modelValue', false)
}

function handleSave() {
  const trimmed = name.value.trim()
  if (!trimmed) {
    errorMessage.value = 'Name is required'
    return
  }

  emit('save', {
    name: trimmed,
    parentId: parentId.value || null,
    color: selectedColor.value
  })

  handleClose()
}
</script>

<template>
  <div
    v-if="modelValue"
    data-testid="taxonomy-node-modal"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn"
    role="dialog"
    aria-modal="true"
    aria-labelledby="taxonomy-modal-title"
  >
    <div
      class="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4"
    >
      <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
        <h2 id="taxonomy-modal-title" class="text-sm font-bold text-slate-900 dark:text-slate-100">
          <template v-if="mode === 'edit'">
            Edit Taxonomy Node
          </template>
          <template v-else-if="parentContextNode">
            Add Child to "{{ parentContextNode.name }}"
          </template>
          <template v-else>
            New Taxonomy Node
          </template>
        </h2>
        <button
          type="button"
          data-testid="close-taxonomy-modal-btn"
          aria-label="Close"
          class="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors cursor-pointer"
          @click="handleClose"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <div
        v-if="errorMessage"
        data-testid="taxonomy-node-error"
        class="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300"
      >
        {{ errorMessage }}
      </div>

      <form class="space-y-4" @submit.prevent="handleSave">
        <!-- Node Name -->
        <div class="space-y-1">
          <label for="taxonomy-node-name" class="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Node Name <span class="text-rose-500">*</span>
          </label>
          <input
            id="taxonomy-node-name"
            v-model="name"
            data-testid="taxonomy-node-name-input"
            type="text"
            placeholder="e.g. Exercise, Cardio, Deep Work"
            class="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <!-- Parent Node -->
        <div class="space-y-1">
          <label for="taxonomy-node-parent" class="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Parent Node
          </label>
          <select
            id="taxonomy-node-parent"
            v-model="parentId"
            data-testid="taxonomy-node-parent-select"
            class="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            <option :value="null">None (Root Level Node)</option>
            <option
              v-for="opt in parentOptions"
              :key="opt.id"
              :value="opt.id"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>

        <!-- Optional Color Badge -->
        <div class="space-y-1.5">
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Color Badge (Optional)
          </label>
          <div class="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              :class="[
                'px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer',
                selectedColor === null
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              ]"
              @click="selectedColor = null"
            >
              Default
            </button>
            <button
              v-for="color in COLOR_OPTIONS"
              :key="color.value"
              type="button"
              :aria-label="color.label"
              :class="[
                'w-6 h-6 rounded-full flex items-center justify-center transition-transform cursor-pointer',
                color.bg,
                selectedColor === color.value ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110' : 'hover:scale-105'
              ]"
              @click="selectedColor = color.value"
            >
              <Check v-if="selectedColor === color.value" class="w-3.5 h-3.5 text-white" />
            </button>
          </div>
        </div>

        <!-- Form Actions -->
        <div class="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            data-testid="cancel-taxonomy-node-btn"
            class="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            @click="handleClose"
          >
            Cancel
          </button>
          <button
            type="submit"
            data-testid="save-taxonomy-node-btn"
            class="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            Save Node
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
