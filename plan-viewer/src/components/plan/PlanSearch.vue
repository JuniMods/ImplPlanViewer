<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { useSearch } from '../../composables'
import { useFiltersStore, usePlansStore } from '../../stores'
import type { PlanMetadata } from '../../types'
import { BaseButton, BaseCard, BaseInput } from '../ui'

const emit = defineEmits<{
  'update:query': [query: string]
}>()

const plansStore = usePlansStore()
const filtersStore = useFiltersStore()
const { query, searchQuery, clearQuery, flush } = useSearch({ debounceMs: 300 })
const searchInput = ref<InstanceType<typeof BaseInput> | null>(null)

const filteredResultCount = computed(
  () =>
    plansStore.currentPlans.filter((plan: PlanMetadata) => filtersStore.filterFunction(plan)).length
)

const resultLabel = computed(
  () => `${filteredResultCount.value} result${filteredResultCount.value === 1 ? '' : 's'}`
)

const placeholder = computed(() =>
  plansStore.currentPlans.some((plan) => plan.freeTextWithheld)
    ? 'Search title, scope, or change areas'
    : 'Search title, objective, scope, or change areas'
)

const focusSearchInput = (): void => {
  searchInput.value?.focus()
}

const clearSearch = (): void => {
  clearQuery()
  focusSearchInput()
}

const shouldIgnoreShortcutTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) {
    return false
  }

  if (target.isContentEditable) {
    return true
  }

  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

const onGlobalKeydown = (event: KeyboardEvent): void => {
  if (
    event.defaultPrevented ||
    event.key !== '/' ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey
  ) {
    return
  }

  if (shouldIgnoreShortcutTarget(event.target)) {
    return
  }

  event.preventDefault()
  focusSearchInput()
}

watch(
  searchQuery,
  (nextQuery) => {
    emit('update:query', nextQuery)
  },
  { immediate: true }
)

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<template>
  <BaseCard padding="compact" class="plan-search" data-testid="plan-search">
    <div class="plan-search__input-wrapper">
      <span aria-hidden="true">🔍</span>
      <label class="sr-only" for="plan-search-input">Search plans</label>
      <BaseInput
        id="plan-search-input"
        ref="searchInput"
        v-model="query"
        type="search"
        data-testid="plan-search-input"
        :placeholder="placeholder"
        autocomplete="off"
        @keydown.enter="flush"
      />
      <BaseButton
        v-if="query"
        data-testid="plan-search-clear"
        aria-label="Clear search"
        @click="clearSearch"
      >
        Clear
      </BaseButton>
    </div>

    <div class="plan-search__meta">
      <span class="plan-search__count" data-testid="plan-search-count" aria-live="polite">{{
        resultLabel
      }}</span>
      <kbd class="plan-search__shortcut" aria-label="Keyboard shortcut">/</kbd>
    </div>
  </BaseCard>
</template>

<style scoped>
.plan-search__input-wrapper,
.plan-search__meta {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.plan-search__meta {
  justify-content: space-between;
}

.plan-search__count {
  font-size: var(--text-body-small);
  color: var(--color-text-secondary);
}

.plan-search__shortcut {
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  padding: 0 var(--space-2);
  color: var(--color-text-secondary);
}
</style>
