<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { Target, Sparkles, Check } from 'lucide-vue-next'
import { useTrackerStore } from '@/stores/tracker'

const store = useTrackerStore()

const PRESET_GOALS = [
  { label: '+25', value: 25 },
  { label: '50', value: 50 },
  { label: '75', value: 75 },
  { label: '100', value: 100 }
]

const goalInput = ref<number | string>(store.dailyPointGoalValue)
const errorMessage = ref<string>('')
const isSuccessMessageShown = ref(false)

const celebrationEnabled = computed({
  get: () => store.isDailyPointGoalCelebrationEnabled,
  set: (val: boolean) => {
    store.setDailyPointGoalCelebration(val)
  }
})

watch(
  () => store.dailyPointGoalValue,
  (newVal) => {
    goalInput.value = newVal
  }
)

function validateAndSaveGoal(val: number | string): boolean {
  errorMessage.value = ''
  isSuccessMessageShown.value = false

  const num = typeof val === 'string' ? Number(val) : val

  if (isNaN(num) || !Number.isInteger(num) || num <= 0) {
    errorMessage.value = 'Goal must be a positive integer greater than 0.'
    return false
  }

  try {
    store.setDailyPointGoal(num)
    goalInput.value = num
    isSuccessMessageShown.value = true
    setTimeout(() => {
      isSuccessMessageShown.value = false
    }, 2000)
    return true
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Invalid goal value.'
    return false
  }
}

function handlePresetClick(presetValue: number) {
  validateAndSaveGoal(presetValue)
}

function handleSave() {
  validateAndSaveGoal(goalInput.value)
}
</script>

<template>
  <section
    data-testid="daily-goal-settings-card"
    class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5"
    aria-labelledby="daily-goal-heading"
  >
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
          <Target class="w-4 h-4" />
        </div>
        <div>
          <h2 id="daily-goal-heading" class="text-base font-bold text-slate-900 dark:text-slate-100 leading-tight">
            Daily Point Goal
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Set your daily goal points and celebration effects
          </p>
        </div>
      </div>
      <div class="text-right">
        <span class="text-xs font-medium text-slate-400 dark:text-slate-500 block">Current</span>
        <span class="text-sm font-bold text-indigo-600 dark:text-indigo-400">
          {{ store.dailyPointGoalValue }} pts
        </span>
      </div>
    </div>

    <!-- Goal Input & Preset Buttons Form -->
    <div class="space-y-4">
      <div class="space-y-2">
        <label for="daily-goal-input" class="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Daily Point Goal
        </label>
        <div class="flex gap-2">
          <div class="relative flex-1">
            <input
              id="daily-goal-input"
              v-model="goalInput"
              data-testid="daily-goal-input"
              type="number"
              min="1"
              step="1"
              class="w-full px-3.5 py-2 text-sm rounded-xl border bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-slate-100 placeholder-slate-400"
              placeholder="e.g. 50"
              @keydown.enter.prevent="handleSave"
            />
            <span class="absolute right-3.5 top-2.5 text-xs font-semibold text-slate-400 dark:text-slate-500 pointer-events-none">
              pts
            </span>
          </div>

          <button
            type="button"
            data-testid="save-goal-btn"
            class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
            @click="handleSave"
          >
            <Check v-if="isSuccessMessageShown" class="w-3.5 h-3.5 text-emerald-300" />
            <span>{{ isSuccessMessageShown ? 'Saved' : 'Save' }}</span>
          </button>
        </div>

        <p
          v-if="errorMessage"
          data-testid="goal-error-message"
          class="text-xs text-rose-600 dark:text-rose-400 font-medium pt-1"
          role="alert"
        >
          {{ errorMessage }}
        </p>
      </div>

      <!-- Quick Preset Buttons -->
      <div class="space-y-1.5">
        <span class="text-xs text-slate-500 dark:text-slate-400 block">
          Quick Presets
        </span>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="preset in PRESET_GOALS"
            :key="preset.value"
            type="button"
            :data-testid="`preset-goal-btn-${preset.value}`"
            :class="[
              'px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer border',
              store.dailyPointGoalValue === preset.value
                ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            ]"
            @click="handlePresetClick(preset.value)"
          >
            {{ preset.label }} pts
          </button>
        </div>
      </div>

      <!-- Toggle Goal Celebration Effects -->
      <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <Sparkles class="w-4 h-4 text-amber-500" />
          <div>
            <label for="celebration-toggle" class="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              Goal Celebration Effects
            </label>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">
              Display animated badges and visual glow effects when daily goal is reached
            </p>
          </div>
        </div>

        <label class="relative inline-flex items-center cursor-pointer">
          <input
            id="celebration-toggle"
            v-model="celebrationEnabled"
            data-testid="celebration-toggle"
            type="checkbox"
            class="sr-only peer"
          />
          <div
            class="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"
          />
        </label>
      </div>
    </div>
  </section>
</template>
