<script setup lang="ts">
import { ref, computed } from 'vue'
import { Plus, Sliders, Archive, ChevronDown, ChevronRight, Network } from 'lucide-vue-next'
import { useTrackerStore } from '@/stores/tracker'
import type {
  EventType,
  CreateEventTypeDto,
  UpdateEventTypeDto,
  TaxonomyNode,
  CreateTaxonomyNodeDto,
  UpdateTaxonomyNodeDto
} from '@/types/domain'
import EventTypeListItem from '@/components/settings/EventTypeListItem.vue'
import EventTypeEditorModal from '@/components/settings/EventTypeEditorModal.vue'
import TaxonomyTreeItem from '@/components/settings/TaxonomyTreeItem.vue'
import TaxonomyNodeModal from '@/components/settings/TaxonomyNodeModal.vue'
import DeleteTaxonomyNodeModal from '@/components/settings/DeleteTaxonomyNodeModal.vue'
import DailyGoalSettingsCard from '@/components/settings/DailyGoalSettingsCard.vue'
import DataBackupSettingsCard from '@/components/settings/DataBackupSettingsCard.vue'
import ThemeSettingsCard from '@/components/settings/ThemeSettingsCard.vue'
import { buildTaxonomyTree } from '@/utils/taxonomy'

const store = useTrackerStore()

const activeEventTypes = computed(() => store.activeEventTypes)
const archivedEventTypes = computed(() => store.archivedEventTypes)
const allEventTypes = computed(() => store.eventTypes)
const taxonomyNodes = computed(() => store.taxonomyNodes)
const taxonomyTree = computed(() => buildTaxonomyTree(store.taxonomyNodes))

const isArchivedSectionOpen = ref(false)

function toggleArchivedSection() {
  isArchivedSectionOpen.value = !isArchivedSectionOpen.value
}

// Event Type Modal state
const isModalOpen = ref(false)
const selectedEventType = ref<EventType | null>(null)

function openCreateModal() {
  selectedEventType.value = null
  isModalOpen.value = true
}

function openEditModal(eventType: EventType) {
  selectedEventType.value = eventType
  isModalOpen.value = true
}

async function handleSave(dto: CreateEventTypeDto | UpdateEventTypeDto) {
  if (selectedEventType.value) {
    await store.updateEventType(selectedEventType.value.id, dto)
  } else {
    await store.addEventType(dto as CreateEventTypeDto)
  }
}

async function handleArchive(id: string) {
  await store.archiveEventType(id)
}

async function handleUnarchive(id: string) {
  await store.unarchiveEventType(id)
}

async function handleMoveUp(id: string) {
  await store.moveActiveEventType(id, 'up')
}

async function handleMoveDown(id: string) {
  await store.moveActiveEventType(id, 'down')
}

// Taxonomy Node Modal state
const isTaxonomyModalOpen = ref(false)
const taxonomyModalMode = ref<'create' | 'edit'>('create')
const selectedTaxonomyNode = ref<TaxonomyNode | null>(null)
const parentContextTaxonomyNode = ref<TaxonomyNode | null>(null)

// Delete Taxonomy Modal state
const isDeleteTaxonomyModalOpen = ref(false)
const nodeToDelete = ref<TaxonomyNode | null>(null)

function openAddRootTaxonomyModal() {
  taxonomyModalMode.value = 'create'
  selectedTaxonomyNode.value = null
  parentContextTaxonomyNode.value = null
  isTaxonomyModalOpen.value = true
}

function handleAddChildTaxonomy(parentNode: TaxonomyNode) {
  taxonomyModalMode.value = 'create'
  selectedTaxonomyNode.value = null
  parentContextTaxonomyNode.value = parentNode
  isTaxonomyModalOpen.value = true
}

function handleEditTaxonomy(node: TaxonomyNode) {
  taxonomyModalMode.value = 'edit'
  selectedTaxonomyNode.value = node
  parentContextTaxonomyNode.value = null
  isTaxonomyModalOpen.value = true
}

function handleDeleteTaxonomy(node: TaxonomyNode) {
  nodeToDelete.value = node
  isDeleteTaxonomyModalOpen.value = true
}

async function handleSaveTaxonomy(dto: CreateTaxonomyNodeDto | UpdateTaxonomyNodeDto) {
  if (taxonomyModalMode.value === 'edit' && selectedTaxonomyNode.value) {
    await store.updateTaxonomyNode(selectedTaxonomyNode.value.id, dto)
  } else {
    await store.addTaxonomyNode(dto as CreateTaxonomyNodeDto)
  }
}

async function handleConfirmDeleteTaxonomy(nodeId: string) {
  await store.deleteTaxonomyNode(nodeId)
  nodeToDelete.value = null
}
</script>

<template>
  <div class="space-y-6 max-w-2xl mx-auto pb-12">
    <!-- Header Section -->
    <div class="flex items-center justify-between px-1">
      <div>
        <h1 class="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <span>Settings & Taxonomies</span>
        </h1>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Manage event types, taxonomies, goals, and preferences
        </p>
      </div>
    </div>

    <!-- Theme / Appearance Configuration Section -->
    <ThemeSettingsCard />

    <!-- Daily Point Goal Configuration Section -->
    <DailyGoalSettingsCard />

    <!-- Data Backup & JSON Export Section -->
    <DataBackupSettingsCard />

    <!-- Event Types Management Section -->
    <section class="space-y-3">
      <div class="flex items-center justify-between px-1">
        <div class="flex items-center gap-2">
          <Sliders class="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <h2 class="text-base font-bold text-slate-800 dark:text-slate-200">
            Event Types
          </h2>
          <span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            {{ activeEventTypes.length }}
          </span>
        </div>

        <button
          type="button"
          data-testid="add-event-type-btn"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
          @click="openCreateModal"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>Add New</span>
        </button>
      </div>

      <!-- Empty State -->
      <div
        v-if="activeEventTypes.length === 0"
        class="flex flex-col items-center justify-center p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-center space-y-2"
      >
        <p class="text-sm font-semibold text-slate-700 dark:text-slate-300">
          No active event types configured
        </p>
        <p class="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
          Click "Add New" above to configure your first event type.
        </p>
      </div>

      <!-- List of Active Event Types with Move Up / Move Down -->
      <div v-else class="space-y-2.5">
        <EventTypeListItem
          v-for="(eventType, index) in activeEventTypes"
          :key="eventType.id"
          :event-type="eventType"
          :taxonomy-path="store.getTaxonomyPath(eventType.taxonomyNodeId)"
          :reorderable="true"
          :can-move-up="index > 0"
          :can-move-down="index < activeEventTypes.length - 1"
          @edit="openEditModal"
          @move-up="handleMoveUp"
          @move-down="handleMoveDown"
        />
      </div>
    </section>

    <!-- Archived Event Types Collapsible Section -->
    <section
      v-if="archivedEventTypes.length > 0"
      data-testid="archived-event-types-section"
      class="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3"
    >
      <button
        type="button"
        data-testid="toggle-archived-section-btn"
        class="flex items-center justify-between w-full px-2 py-1.5 text-left rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group"
        @click="toggleArchivedSection"
      >
        <div class="flex items-center gap-2">
          <Archive class="w-4 h-4 text-slate-500 dark:text-slate-400" />
          <h2 class="text-sm font-bold text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-slate-100 transition-colors">
            Archived Event Types ({{ archivedEventTypes.length }})
          </h2>
        </div>
        <component
          :is="isArchivedSectionOpen ? ChevronDown : ChevronRight"
          class="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors"
        />
      </button>

      <!-- Collapsed / Expanded Content -->
      <div v-if="isArchivedSectionOpen" class="space-y-2.5 pt-1 pl-1">
        <p class="text-xs text-slate-500 dark:text-slate-400 px-1">
          Archived event types are hidden from the Quick Log grid. Past occurrences and point history are preserved.
        </p>

        <div class="space-y-2.5">
          <EventTypeListItem
            v-for="eventType in archivedEventTypes"
            :key="eventType.id"
            :event-type="eventType"
            :taxonomy-path="store.getTaxonomyPath(eventType.taxonomyNodeId)"
            :is-archived="true"
            @unarchive="handleUnarchive"
          />
        </div>
      </div>
    </section>

    <!-- Event Type Creator / Editor Modal -->
    <EventTypeEditorModal
      v-model="isModalOpen"
      :event-type="selectedEventType"
      :taxonomy-nodes="taxonomyNodes"
      @save="handleSave"
      @archive="handleArchive"
    />

    <!-- Taxonomy Tree Management Section -->
    <section data-testid="taxonomy-tree-section" class="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
      <div class="flex items-center justify-between px-1">
        <div class="flex items-center gap-2">
          <Network class="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <h2 class="text-base font-bold text-slate-800 dark:text-slate-200">
            Taxonomy Tree
          </h2>
          <span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            {{ taxonomyNodes.length }}
          </span>
        </div>

        <button
          type="button"
          data-testid="add-root-taxonomy-btn"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
          @click="openAddRootTaxonomyModal"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>Add Root</span>
        </button>
      </div>

      <p class="text-xs text-slate-500 dark:text-slate-400 px-1">
        Organize your habits and activities into hierarchical paths (e.g. Health &gt; Exercise &gt; Calisthenics) for rolled up dashboard insights.
      </p>

      <!-- Empty State -->
      <div
        v-if="taxonomyNodes.length === 0"
        class="flex flex-col items-center justify-center p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-center space-y-2"
      >
        <p class="text-sm font-semibold text-slate-700 dark:text-slate-300">
          No taxonomy nodes configured
        </p>
        <p class="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
          Click "Add Root" to create your first top-level taxonomy branch.
        </p>
      </div>

      <!-- Nested Tree View -->
      <div v-else class="space-y-2">
        <TaxonomyTreeItem
          v-for="treeNode in taxonomyTree"
          :key="treeNode.id"
          :node="treeNode"
          :event-types="allEventTypes"
          @add-child="handleAddChildTaxonomy"
          @edit="handleEditTaxonomy"
          @delete="handleDeleteTaxonomy"
        />
      </div>
    </section>

    <!-- Taxonomy Node Modal (Create/Edit) -->
    <TaxonomyNodeModal
      v-model="isTaxonomyModalOpen"
      :mode="taxonomyModalMode"
      :node-to-edit="selectedTaxonomyNode"
      :parent-context-node="parentContextTaxonomyNode"
      :taxonomy-nodes="taxonomyNodes"
      @save="handleSaveTaxonomy"
    />

    <!-- Delete Taxonomy Node Confirmation Modal -->
    <DeleteTaxonomyNodeModal
      v-model="isDeleteTaxonomyModalOpen"
      :node="nodeToDelete"
      :all-nodes="taxonomyNodes"
      :all-event-types="allEventTypes"
      @confirm="handleConfirmDeleteTaxonomy"
    />
  </div>
</template>
