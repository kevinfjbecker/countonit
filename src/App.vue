<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import AppShell from '@/components/layout/AppShell.vue'
import LogView from '@/views/LogView.vue'
import DashboardView from '@/views/DashboardView.vue'
import HistoryView from '@/views/HistoryView.vue'
import SettingsView from '@/views/SettingsView.vue'
import { useTrackerStore } from '@/stores/tracker'
import { applyTheme, getSystemPrefersDark, subscribeToSystemTheme } from '@/utils/theme'
import type { NavTabId } from '@/types/navigation'

const activeTab = ref<NavTabId>('log')
const trackerStore = useTrackerStore()

let unsubscribeSystemTheme: (() => void) | null = null

watch(
  () => trackerStore.settings.theme,
  (theme) => {
    applyTheme(theme)
  },
  { immediate: true }
)

onMounted(async () => {
  unsubscribeSystemTheme = subscribeToSystemTheme((prefersDark) => {
    if (trackerStore.settings.theme === 'system') {
      applyTheme('system', prefersDark)
    }
  })

  if (!trackerStore.isInitialized) {
    await trackerStore.initialize()
  }
  applyTheme(trackerStore.settings.theme, getSystemPrefersDark())
})

onUnmounted(() => {
  unsubscribeSystemTheme?.()
  unsubscribeSystemTheme = null
})

const currentViewComponent = computed(() => {
  switch (activeTab.value) {
    case 'log':
      return LogView
    case 'dashboard':
      return DashboardView
    case 'history':
      return HistoryView
    case 'settings':
      return SettingsView
  }
})
</script>

<template>
  <AppShell
    v-model:active-tab="activeTab"
  >
    <component :is="currentViewComponent" />
  </AppShell>
</template>
