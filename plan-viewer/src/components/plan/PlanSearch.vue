<script setup lang="ts">
import { computed, ref } from 'vue'

import { useKeyboard, usePlanList, useSearch } from '../../composables'
import { isComposing } from '../../utils'
import { BaseButton, BaseIcon, BaseInput } from '../ui'

const { draft, setDraft, flush, clear } = useSearch()
const searchInput = ref<InstanceType<typeof BaseInput> | null>(null)

const { plans } = usePlanList()
const hint = computed(() =>
  plans.value.some((plan) => plan.freeTextWithheld)
    ? 'Search title, number, scope, and all sections except objective, current state, and notes'
    : 'Search title, number, scope, and all sections'
)

const focusSearchInput = (): void => {
  searchInput.value?.focus()
}

const clearSearch = (): void => {
  clear()
  focusSearchInput()
}

const submit = (event: KeyboardEvent): void => {
  if (!isComposing(event)) {
    flush()
  }
}

useKeyboard({ onFocusSearch: focusSearchInput })
</script>

<template>
  <div class="plan-search" role="search" data-testid="plan-search">
    <BaseIcon name="search" class="plan-search__icon" />
    <label class="sr-only" for="plan-search-input">Search plans</label>
    <BaseInput
      id="plan-search-input"
      ref="searchInput"
      :model-value="draft"
      class="plan-search__input"
      type="search"
      data-testid="plan-search-input"
      :placeholder="hint"
      :title="hint"
      autocomplete="off"
      aria-keyshortcuts="/"
      @update:model-value="setDraft"
      @keydown.enter="submit"
    />
    <BaseButton
      v-if="draft"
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
