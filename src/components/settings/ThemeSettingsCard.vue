<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { Monitor, Sun, Moon, SunMoon } from 'lucide-vue-next'
import { useTrackerStore } from '@/stores/tracker'
import { getSystemPrefersDark, subscribeToSystemTheme, type ThemePreference } from '@/utils/theme'

const store = useTrackerStore()
const systemPrefersDark = ref(getSystemPrefersDark())
let unsubscribe: (() => void) | null = null

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference
  label: string
  icon: typeof Monitor
}> = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon }
]

const currentTheme = computed(() => store.settings.theme)

const systemStatusLabel = computed(() =>
  systemPrefersDark.value ? 'Currently dark' : 'Currently light'
)

async function selectTheme(theme: ThemePreference) {
  await store.setTheme(theme)
}

onMounted(() => {
  systemPrefersDark.value = getSystemPrefersDark()
  unsubscribe = subscribeToSystemTheme((prefersDark) => {
    systemPrefersDark.value = prefersDark
  })
})

onUnmounted(() => {
  unsubscribe?.()
  unsubscribe = null
})
</script>

<template>
  <section
    data-testid="theme-settings-card"
    class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
    aria-labelledby="theme-settings-heading"
  >
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
          <SunMoon class="w-4 h-4" />
        </div>
        <div>
          <h2 id="theme-settings-heading" class="text-base font-bold text-slate-900 dark:text-slate-100 leading-tight">
            Appearance
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Choose light, dark, or match your device setting
          </p>
        </div>
      </div>
    </div>

    <div
      role="radiogroup"
      aria-label="Theme preference"
      class="grid grid-cols-3 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70"
    >
      <button
        v-for="option in THEME_OPTIONS"
        :key="option.value"
        type="button"
        role="radio"
        :aria-checked="currentTheme === option.value"
        :data-testid="`theme-option-${option.value}`"
        class="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500"
        :class="
          currentTheme === option.value
            ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
        "
        @click="selectTheme(option.value)"
      >
        <component :is="option.icon" class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{{ option.label }}</span>
      </button>
    </div>

    <p
      v-if="currentTheme === 'system'"
      data-testid="theme-system-status"
      class="text-xs text-slate-500 dark:text-slate-400"
    >
      System ({{ systemStatusLabel }})
    </p>
  </section>
</template>
