<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useFilter } from '../../composables'
import { usePlansStore } from '../../stores'
import {
  PlanType,
  Priority,
  isFilterState,
  type FilterState,
  type PlanType as PlanTypeValue,
  type Priority as PriorityValue,
} from '../../types'
import { BaseButton, BaseCard, BaseInput } from '../ui'

const SESSION_STORAGE_KEY = 'impl-plan-viewer-filters'

const emit = defineEmits<{
  'update:filters': [filters: FilterState]
}>()

const plansStore = usePlansStore()

const filters = (() => {
  if (typeof window === 'undefined') {
    return useFilter({ syncWithUrl: false })
  }

  try {
    const route = useRoute()
    const router = useRouter()

    return useFilter({
      routeQuery: computed(() => route.query),
      replaceRouteQuery: (query) => router.replace({ query }).then(() => undefined),
    })
  } catch {
    return useFilter({ syncWithUrl: false })
  }
})()

const typeOptions = Object.values(PlanType) as PlanTypeValue[]
const priorityOptions = Object.values(Priority) as PriorityValue[]
const scopeInput = ref('')

const canUseSessionStorage = (): boolean =>
  typeof window !== 'undefined' && 'sessionStorage' in window

const availableScopes = computed(() => {
  const scopeValues = new Set<string>()

  Object.values(plansStore.byRepository).forEach((plans) => {
    plans.forEach((plan) => {
      const normalized = plan.scope.trim()
      if (normalized) {
        scopeValues.add(normalized)
      }
    })
  })

  filters.scopes.value.forEach((scope) => {
    const normalized = scope.trim()
    if (normalized) {
      scopeValues.add(normalized)
    }
  })

  return [...scopeValues].sort((left, right) => left.localeCompare(right))
})

const normalizeScope = (value: string): string => value.trim()

const hasScope = (value: string): boolean =>
  filters.scopes.value.some((scope) => scope.toLowerCase() === value.toLowerCase())

const addScope = (value: string): void => {
  const normalized = normalizeScope(value)
  if (!normalized || hasScope(normalized)) {
    return
  }

  filters.setScopes([...filters.scopes.value, normalized])
  scopeInput.value = ''
}

const removeScope = (value: string): void => {
  filters.setScopes(filters.scopes.value.filter((scope) => scope !== value))
}

const toggleType = (value: PlanTypeValue): void => {
  const nextTypes = filters.types.value.includes(value)
    ? filters.types.value.filter((type) => type !== value)
    : [...filters.types.value, value]

  filters.setTypes(nextTypes)
}

const togglePriority = (value: PriorityValue): void => {
  const nextPriorities = filters.priorities.value.includes(value)
    ? filters.priorities.value.filter((priority) => priority !== value)
    : [...filters.priorities.value, value]

  filters.setPriorities(nextPriorities)
}

const updateCompletionMin = (event: Event): void => {
  const value = Number.parseInt((event.target as HTMLInputElement).value, 10)
  filters.setCompletionRange(Number.isFinite(value) ? value : 0, filters.completionMax.value)
}

const updateCompletionMax = (event: Event): void => {
  const value = Number.parseInt((event.target as HTMLInputElement).value, 10)
  filters.setCompletionRange(filters.completionMin.value, Number.isFinite(value) ? value : 100)
}

const currentFilters = computed<FilterState>(() => ({
  types: [...filters.types.value],
  priorities: [...filters.priorities.value],
  scopes: [...filters.scopes.value],
  completionMin: filters.completionMin.value,
  completionMax: filters.completionMax.value,
  searchQuery: filters.searchQuery.value,
}))

const saveToSessionStorage = (nextFilters: FilterState): void => {
  if (!canUseSessionStorage()) {
    return
  }

  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextFilters))
  } catch {
    // Ignore storage access errors and keep filters in memory.
  }
}

const loadFromSessionStorage = (): void => {
  if (!canUseSessionStorage()) {
    return
  }

  if (filters.toUrlQuery().toString().length > 0) {
    return
  }

  try {
    const persisted = window.sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (!persisted) {
      return
    }

    const parsed = JSON.parse(persisted) as unknown
    if (isFilterState(parsed)) {
      filters.applyFilters(parsed)
    }
  } catch {
    // Ignore storage access errors and keep default filters.
  }
}

watch(
  currentFilters,
  (nextFilters) => {
    emit('update:filters', nextFilters)
    saveToSessionStorage(nextFilters)
  },
  { deep: true, immediate: true }
)

onMounted(() => {
  loadFromSessionStorage()
})
</script>

<template>
  <BaseCard class="plan-filters" data-testid="plan-filters">
    <header class="plan-filters__header">
      <h2 class="plan-filters__title">Filters</h2>
      <p class="plan-filters__count">
        <span data-testid="plan-filters-count">{{ filters.activeFilterCount.value }}</span>
        <span class="sr-only"> active</span>
      </p>
    </header>

    <div
      class="plan-filters__group"
      role="group"
      aria-labelledby="plan-filters-types-label"
      data-testid="plan-filters-types"
    >
      <p id="plan-filters-types-label" class="plan-filters__label">Type</p>
      <div class="plan-filters__chips">
        <button
          v-for="type in typeOptions"
          :key="type"
          type="button"
          class="plan-filters__chip"
          :class="{ 'plan-filters__chip--active': filters.types.value.includes(type) }"
          :aria-pressed="filters.types.value.includes(type)"
          @click="toggleType(type)"
        >
          {{ type }}
        </button>
      </div>
    </div>

    <div
      class="plan-filters__group"
      role="group"
      aria-labelledby="plan-filters-priorities-label"
      data-testid="plan-filters-priorities"
    >
      <p id="plan-filters-priorities-label" class="plan-filters__label">Priority</p>
      <div class="plan-filters__chips">
        <button
          v-for="priority in priorityOptions"
          :key="priority"
          type="button"
          class="plan-filters__chip"
          :class="{ 'plan-filters__chip--active': filters.priorities.value.includes(priority) }"
          :aria-pressed="filters.priorities.value.includes(priority)"
          @click="togglePriority(priority)"
        >
          {{ priority }}
        </button>
      </div>
    </div>

    <div class="plan-filters__group" data-testid="plan-filters-scopes">
      <label class="plan-filters__label" for="plan-filters-scope-input">Scope</label>
      <div class="plan-filters__scope-input-row">
        <BaseInput
          id="plan-filters-scope-input"
          v-model="scopeInput"
          type="text"
          list="plan-filters-scope-options"
          placeholder="Add scope"
          autocomplete="off"
          @keydown.enter.prevent="addScope(scopeInput)"
        />
        <BaseButton :disabled="!scopeInput.trim()" @click="addScope(scopeInput)">Add</BaseButton>
      </div>
      <datalist id="plan-filters-scope-options">
        <option v-for="scope in availableScopes" :key="scope" :value="scope" />
      </datalist>
      <div class="plan-filters__chips">
        <button
          v-for="scope in filters.scopes.value"
          :key="scope"
          type="button"
          class="plan-filters__chip plan-filters__chip--active"
          @click="removeScope(scope)"
        >
          <span class="sr-only">Remove scope </span>{{ scope }} <span aria-hidden="true">×</span>
        </button>
      </div>
    </div>

    <div
      class="plan-filters__group"
      role="group"
      aria-labelledby="plan-filters-completion-label"
      data-testid="plan-filters-completion"
    >
      <p id="plan-filters-completion-label" class="plan-filters__label">Completion</p>
      <div class="plan-filters__range-row">
        <label class="plan-filters__range-label" for="plan-filters-completion-min">
          Min {{ filters.completionMin.value }}%
        </label>
        <input
          id="plan-filters-completion-min"
          type="range"
          min="0"
          max="100"
          :value="filters.completionMin.value"
          @input="updateCompletionMin"
        />
      </div>
      <div class="plan-filters__range-row">
        <label class="plan-filters__range-label" for="plan-filters-completion-max">
          Max {{ filters.completionMax.value }}%
        </label>
        <input
          id="plan-filters-completion-max"
          type="range"
          min="0"
          max="100"
          :value="filters.completionMax.value"
          @input="updateCompletionMax"
        />
      </div>
    </div>

    <div class="plan-filters__actions">
      <BaseButton :disabled="!filters.hasActiveFilters.value" @click="filters.clearFilters()">
        Clear filters
      </BaseButton>
    </div>
  </BaseCard>
</template>

<style scoped>
.plan-filters {
  gap: var(--space-4);
}

.plan-filters__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.plan-filters__title {
  font-size: var(--text-h3);
  line-height: var(--line-height-h3);
}

.plan-filters__count {
  position: relative;
  min-width: 24px;
  border-radius: var(--radius-sm);
  font-size: var(--text-caption);
  font-weight: var(--font-weight-semibold);
  line-height: 24px;
  text-align: center;
  background: var(--color-primary-tint);
  color: var(--color-on-primary-tint);
}

.plan-filters__group {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-2);
}

.plan-filters__label {
  font-size: var(--text-body-small);
  font-weight: var(--font-weight-semibold);
}

.plan-filters__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.plan-filters__chip {
  position: relative;
  max-width: 100%;
  min-height: 32px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-default);
  padding: 0 var(--space-3);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--text-caption);
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.plan-filters__chip:hover {
  background: var(--color-surface-hover);
}

.plan-filters__chip--active,
.plan-filters__chip--active:hover {
  border-color: var(--color-primary);
  background: var(--color-primary-tint);
  color: var(--color-on-primary-tint);
}

.plan-filters__scope-input-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.plan-filters__range-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-1);
}

.plan-filters__range-label {
  font-size: var(--text-caption);
  color: var(--color-text-secondary);
}

.plan-filters__actions {
  display: flex;
  justify-content: flex-end;
}
</style>
