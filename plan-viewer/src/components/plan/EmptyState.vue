<script setup lang="ts">
import { computed } from 'vue'

import { BaseButton } from '../ui'

const props = withDefaults(
  defineProps<{
    filtered?: boolean
    title?: string
    message?: string
    clearLabel?: string
  }>(),
  {
    filtered: false,
    title: '',
    message: '',
    clearLabel: 'Clear filters',
  }
)

const emit = defineEmits<{
  clear: []
}>()

const fallbackMessage = computed(() =>
  props.filtered
    ? 'No plans match the current filters.'
    : 'No plans found in this repository yet. Check back soon for new implementation plans.'
)

const resolvedMessage = computed(() => {
  const trimmed = props.message.trim()
  return trimmed.length > 0 ? trimmed : fallbackMessage.value
})

const resolvedTitle = computed(
  () => props.title || (props.filtered ? 'No results' : 'No plans yet')
)

const onClear = (): void => {
  emit('clear')
}
</script>

<template>
  <section class="empty-state" data-testid="plan-empty-state">
    <h3 class="empty-state__title">{{ resolvedTitle }}</h3>
    <p class="empty-state__message" data-testid="plan-grid-empty">
      {{ resolvedMessage }}
    </p>
    <slot />
    <BaseButton v-if="filtered" data-testid="plan-empty-state-clear" @click="onClear">
      {{ clearLabel }}
    </BaseButton>
  </section>
</template>

<style scoped>
.empty-state {
  display: grid;
  gap: var(--space-3);
  justify-items: center;
  place-content: center;
  min-height: 240px;
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-md);
  padding: var(--space-8);
  background: var(--color-surface-inset);
  text-align: center;
}

.empty-state__title {
  font-size: var(--text-h2);
  line-height: var(--line-height-h2);
}

.empty-state__message {
  max-width: 480px;
  color: var(--color-text-secondary);
}
</style>
