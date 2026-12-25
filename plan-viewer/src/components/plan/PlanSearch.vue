<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { useSearch } from '../../composables'
import { usePlansStore } from '../../stores'
import { BaseButton, BaseIcon, BaseInput } from '../ui'

const emit = defineEmits<{
  'update:query': [query: string]
}>()

const { query, searchQuery, clearQuery, flush } = useSearch({ debounceMs: 300 })
const searchInput = ref<InstanceType<typeof BaseInput> | null>(null)

const plansStore = usePlansStore()
const hint = computed(() =>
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
  <div class="plan-search" role="search" data-testid="plan-search">
    <BaseIcon name="search" class="plan-search__icon" />
    <label class="sr-only" for="plan-search-input">Search plans</label>
    <BaseInput
      id="plan-search-input"
      ref="searchInput"
      v-model="query"
      class="plan-search__input"
      type="search"
      data-testid="plan-search-input"
      :placeholder="hint"
      :title="hint"
      autocomplete="off"
      aria-keyshortcuts="/"
      @keydown.enter="flush"
    />
    <BaseButton
      v-if="query"
      icon
      class="plan-search__clear"
      data-testid="plan-search-clear"
      aria-label="Clear search"
      title="Clear search"
      @click="clearSearch"
    >
      <BaseIcon name="close" />
    </BaseButton>
    <kbd v-else class="plan-search__shortcut" aria-hidden="true">/</kbd>
  </div>
</template>

<style scoped>
.plan-search {
  position: relative;
  display: flex;
  align-items: center;
}

.plan-search__icon,
.plan-search__shortcut {
  position: absolute;
  color: var(--color-text-muted);
  pointer-events: none;
}

.plan-search__icon {
  left: var(--space-3);
}

.plan-search__input {
  padding-inline: var(--space-8);
}

/* The button beside it also exists in Firefox and can be reached with the keyboard. */
.plan-search__input::-webkit-search-cancel-button {
  display: none;
}

.plan-search__clear {
  position: absolute;
  right: 2px;
  border-color: transparent;
}

.plan-search__shortcut {
  right: var(--space-2);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  padding: 0 var(--space-2);
}
</style>
