<script setup lang="ts">
import { ref, computed } from 'vue'
import { PlusCircle, Sparkles, ArrowUpDown, ArrowUp, ArrowDown, Check } from 'lucide-vue-next'
import { useTrackerStore } from '@/stores/tracker'
import type { EventType, Occurrence } from '@/types/domain'
import EventCard from '@/components/events/EventCard.vue'
import QuantityStepperModal from '@/components/events/QuantityStepperModal.vue'
import UndoToast from '@/components/feedback/UndoToast.vue'

const store = useTrackerStore()

const activeEventTypes = computed(() => store.activeEventTypes)
const lastLoggedOccurrence = ref<Occurrence | null>(null)
const showUndoToast = ref(false)

const selectedEventTypeForQuantity = ref<EventType | null>(null)
const showQuantityModal = ref(false)

// Reordering mode state
const isReorderMode = ref(false)
const draggedId = ref<string | null>(null)
const dragOverId = ref<string | null>(null)

function toggleReorderMode() {
  isReorderMode.value = !isReorderMode.value
}

async function handleMoveUp(id: string) {
  await store.moveActiveEventType(id, 'up')
}

async function handleMoveDown(id: string) {
  await store.moveActiveEventType(id, 'down')
}

// Drag and drop handlers
function handleDragStart(e: DragEvent, id: string) {
  draggedId.value = id
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', id)
  }
}

function handleDragOver(e: DragEvent, id: string) {
  e.preventDefault()
  if (e.dataTransfer) {
    e.dataTransfer.dropEffect = 'move'
  }
  dragOverId.value = id
}

function handleDragLeave(id: string) {
  if (dragOverId.value === id) {
    dragOverId.value = null
  }
}

async function handleDrop(e: DragEvent, targetId: string) {
  e.preventDefault()
  const sourceId = draggedId.value || e.dataTransfer?.getData('text/plain')
  draggedId.value = null
  dragOverId.value = null

  if (!sourceId || sourceId === targetId) return

  const currentList = [...store.activeEventTypes]
  const fromIndex = currentList.findIndex(item => item.id === sourceId)
  const toIndex = currentList.findIndex(item => item.id === targetId)

  if (fromIndex !== -1 && toIndex !== -1) {
    const [moved] = currentList.splice(fromIndex, 1)
    currentList.splice(toIndex, 0, moved)
    await store.reorderEventTypes(currentList.map(item => item.id))
  }
}

function handleDragEnd() {
  draggedId.value = null
  dragOverId.value = null
}

async function handleTap(eventType: EventType) {
  if (isReorderMode.value) return
  const occurrence = await store.logOccurrence({
    eventTypeId: eventType.id
  })
  if (occurrence) {
    lastLoggedOccurrence.value = occurrence
    showUndoToast.value = true
  }
}

function handleCustomQuantity(eventType: EventType) {
  if (isReorderMode.value) return
  selectedEventTypeForQuantity.value = eventType
  showQuantityModal.value = true
}

async function handleQuantitySubmit({
  eventType,
  quantity,
  subtypeId
}: {
  eventType: EventType
  quantity: number
  subtypeId?: string | null
}) {
  const occurrence = await store.logOccurrence({
    eventTypeId: eventType.id,
    quantity,
    subtypeId
  })
  if (occurrence) {
    lastLoggedOccurrence.value = occurrence
    showUndoToast.value = true
  }
}

async function handleUndo(occurrenceId: string) {
  await store.undoOccurrence(occurrenceId)
  showUndoToast.value = false
  lastLoggedOccurrence.value = null
}

function handleDismiss() {
  showUndoToast.value = false
  lastLoggedOccurrence.value = null
}
</script>

<template>
  <div class="space-y-4 max-w-4xl mx-auto">
    <!-- Header Section -->
    <div class="flex items-center justify-between px-1">
      <div>
        <h1 class="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <span>Quick Log</span>
          <Sparkles class="w-4 h-4 text-amber-500" />
        </h1>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Tap any card to record an occurrence instantly
        </p>
      </div>

      <!-- Reorder Button -->
      <button
        v-if="store.isInitialized && activeEventTypes.length > 1"
        type="button"
        data-testid="toggle-reorder-mode-btn"
        :class="[
          'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-2xs',
          isReorderMode
            ? 'bg-indigo-600 text-white hover:bg-indigo-700'
            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60'
        ]"
        @click="toggleReorderMode"
      >
        <component :is="isReorderMode ? Check : ArrowUpDown" class="w-3.5 h-3.5" />
        <span>{{ isReorderMode ? 'Done' : 'Reorder' }}</span>
      </button>
    </div>

    <!-- Loading State while initializing -->
    <div
      v-if="!store.isInitialized"
      class="flex flex-col items-center justify-center min-h-[300px] text-center p-8 space-y-3"
      data-testid="loading-state"
    >
      <div class="w-8 h-8 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
      <p class="text-xs text-slate-400">Loading event types...</p>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="activeEventTypes.length === 0"
      class="flex flex-col items-center justify-center min-h-[300px] text-center p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-3"
    >
      <div class="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-500 dark:text-indigo-400 flex items-center justify-center shadow-xs">
        <PlusCircle class="w-7 h-7" />
      </div>
      <div class="space-y-1">
        <h2 class="text-base font-semibold text-slate-800 dark:text-slate-100">No event types found</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
          Configure new event types or unarchive existing ones in Settings to begin logging.
        </p>
      </div>
    </div>

    <!-- Active Event Type Cards Grid -->
    <div
      v-else
      class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4"
    >
      <div
        v-for="(eventType, index) in activeEventTypes"
        :key="eventType.id"
        :data-testid="`log-card-container-${eventType.id}`"
        :draggable="isReorderMode"
        :class="[
          'relative rounded-2xl transition-all select-none',
          draggedId === eventType.id ? 'opacity-40 scale-95' : '',
          dragOverId === eventType.id ? 'ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-slate-900 scale-102' : ''
        ]"
        @dragstart="handleDragStart($event, eventType.id)"
        @dragover="handleDragOver($event, eventType.id)"
        @dragleave="handleDragLeave(eventType.id)"
        @drop="handleDrop($event, eventType.id)"
        @dragend="handleDragEnd"
      >
        <EventCard
          :event-type="eventType"
          @tap="handleTap"
          @custom-quantity="handleCustomQuantity"
        />

        <!-- Reorder overlay controls (Move up / Move down) -->
        <div
          v-if="isReorderMode"
          :data-testid="`reorder-controls-${eventType.id}`"
          class="absolute inset-x-2 bottom-2 z-30 flex items-center justify-between p-1 rounded-xl bg-slate-900/85 backdrop-blur-xs border border-white/10 shadow-lg text-white"
        >
          <button
            type="button"
            :data-testid="`move-up-card-${eventType.id}`"
            :aria-label="`Move ${eventType.name} up`"
            :disabled="index === 0"
            :class="[
              'p-1.5 rounded-lg transition-colors flex items-center justify-center',
              index === 0
                ? 'opacity-30 cursor-not-allowed'
                : 'hover:bg-white/20 active:bg-white/30 cursor-pointer'
            ]"
            @click.stop="handleMoveUp(eventType.id)"
          >
            <ArrowUp class="w-4 h-4" />
          </button>

          <span class="text-[10px] font-semibold tracking-wider uppercase opacity-75">
            #{{ index + 1 }}
          </span>

          <button
            type="button"
            :data-testid="`move-down-card-${eventType.id}`"
            :aria-label="`Move ${eventType.name} down`"
            :disabled="index === activeEventTypes.length - 1"
            :class="[
              'p-1.5 rounded-lg transition-colors flex items-center justify-center',
              index === activeEventTypes.length - 1
                ? 'opacity-30 cursor-not-allowed'
                : 'hover:bg-white/20 active:bg-white/30 cursor-pointer'
            ]"
            @click.stop="handleMoveDown(eventType.id)"
          >
            <ArrowDown class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>

    <!-- Quantity Stepper Bottom Sheet Modal -->
    <QuantityStepperModal
      v-model="showQuantityModal"
      :event-type="selectedEventTypeForQuantity"
      @submit="handleQuantitySubmit"
    />

    <!-- Undo Toast Notification -->
    <UndoToast
      v-model="showUndoToast"
      :occurrence-id="lastLoggedOccurrence?.id"
      :event-type-name="lastLoggedOccurrence?.snapshot.eventTypeName"
      :points="lastLoggedOccurrence?.snapshot.calculatedPoints"
      @undo="handleUndo"
      @dismiss="handleDismiss"
    />
  </div>
</template>
