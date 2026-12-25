<script setup lang="ts">
import { computed, ref } from 'vue'

import { useDraft, usePlanList } from '../../composables'
import {
  PlanType,
  Priority,
  type PlanType as PlanTypeValue,
  type Priority as PriorityValue,
} from '../../types'
import { isComposing } from '../../utils'
import { toPlainText } from '../../utils/parsers/markdownText'
import { splitScope } from '../../utils/parsers/scopeAreas'
import { BaseButton, BaseCard, BaseInput } from '../ui'

interface CompletionRange {
  min: number
  max: number
}

const { options, plans, activeFilterCount, clearCount, update, clearFilters } = usePlanList()

const typeOptions = Object.values(PlanType) as PlanTypeValue[]
const priorityOptions = Object.values(Priority) as PriorityValue[]
const scopeInput = ref('')

/** Spellings that only differ in upper and lower case lead to the same plans. */
const availableScopes = computed(() => {
  const scopes = new Map(
    plans.value
      .flatMap(({ scope }) => splitScope(scope))
      .map((scope) => [scope.toLowerCase(), scope])
  )
  return [...scopes.values()].sort((left, right) => left.localeCompare(right))
})

const toggle = <T,>(values: T[], value: T): T[] =>
  values.includes(value) ? values.filter((entry) => entry !== value) : [...values, value]

const addScope = (): void => {
  const scope = scopeInput.value.trim()
  const isNew = options.value.scopes.every((entry) => entry.toLowerCase() !== scope.toLowerCase())

  if (scope && isNew) {
    void update({ scopes: [...options.value.scopes, scope] })
  }
  scopeInput.value = ''
}

const submitScope = (event: KeyboardEvent): void => {
  if (!isComposing(event)) {
    event.preventDefault()
    addScope()
  }
}

// Dragging changes the value many times a second. Safari allows 100 new addresses in 30 seconds.
const { draft: completion, setDraft: setCompletion } = useDraft<CompletionRange>({
  source: () => ({ min: options.value.completionMin, max: options.value.completionMax }),
  apply: ({ min, max }) => void update({ completionMin: min, completionMax: max }),
  isApplied: (draft, range) => draft.min === range.min && draft.max === range.max,
  resetOn: () => clearCount.value,
})

const getValue = (event: Event): number => Number((event.target as HTMLInputElement).value)

/** One end of the range pushes the other one along. */
const updateCompletionMin = (event: Event): void => {
  const min = getValue(event)
  setCompletion({ min, max: Math.max(min, completion.value.max) })
}

const updateCompletionMax = (event: Event): void => {
  const max = getValue(event)
  setCompletion({ min: Math.min(completion.value.min, max), max })
}
</script>

<template>
  <BaseCard class="plan-filters" data-testid="plan-filters">
    <header class="plan-filters__header">
      <h2 class="plan-filters__title">Filters</h2>
      <p class="plan-filters__count">
        <span data-testid="plan-filters-count">{{ activeFilterCount }}</span>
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
          :class="{ 'plan-filters__chip--active': options.types.includes(type) }"
          :aria-pressed="options.types.includes(type)"
          @click="update({ types: toggle(options.types, type) })"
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
          :class="{ 'plan-filters__chip--active': options.priorities.includes(priority) }"
          :aria-pressed="options.priorities.includes(priority)"
          @click="update({ priorities: toggle(options.priorities, priority) })"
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
          @keydown.enter="submitScope"
        />
        <BaseButton :disabled="!scopeInput.trim()" @click="addScope">Add</BaseButton>
      </div>
      <datalist id="plan-filters-scope-options">
        <option v-for="scope in availableScopes" :key="scope" :value="scope" />
      </datalist>
      <div class="plan-filters__chips">
        <button
          v-for="scope in options.scopes"
          :key="scope"
          type="button"
          class="plan-filters__chip plan-filters__chip--active"
          @click="update({ scopes: toggle(options.scopes, scope) })"
        >
          <span class="sr-only">Remove scope </span>{{ toPlainText(scope) }}
          <span aria-hidden="true">×</span>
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
          Min {{ completion.min }}%
        </label>
        <input
          id="plan-filters-completion-min"
          type="range"
          min="0"
          max="100"
          :value="completion.min"
          @input="updateCompletionMin"
        />
      </div>
      <div class="plan-filters__range-row">
        <label class="plan-filters__range-label" for="plan-filters-completion-max">
          Max {{ completion.max }}%
        </label>
        <input
          id="plan-filters-completion-max"
          type="range"
          min="0"
          max="100"
          :value="completion.max"
          @input="updateCompletionMax"
        />
      </div>
    </div>

    <div class="plan-filters__actions">
      <BaseButton :disabled="activeFilterCount === 0" @click="clearFilters">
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
