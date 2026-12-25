<script setup lang="ts">
import BaseIcon from './BaseIcon.vue'

const open = defineModel<boolean>('open', { default: false })

const onToggle = (event: Event): void => {
  open.value = (event.currentTarget as HTMLDetailsElement).open
}
</script>

<template>
  <details class="base-disclosure" :open="open" @toggle="onToggle">
    <summary class="base-disclosure__summary">
      <BaseIcon name="chevron" class="base-disclosure__arrow" />
      <slot name="summary" />
    </summary>
    <div class="base-disclosure__content">
      <slot />
    </div>
  </details>
</template>

<style scoped>
/* The padding belongs to the summary, so that the whole closed area can be clicked. */
.base-disclosure__summary {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  border-radius: var(--radius-md);
  padding: var(--space-3) var(--space-4);
  list-style: none;
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.base-disclosure__summary::-webkit-details-marker {
  display: none;
}

.base-disclosure__summary:hover {
  background: var(--color-surface-hover);
}

.base-disclosure__arrow {
  color: var(--color-text-secondary);
  transition: transform var(--transition-normal);
}

.base-disclosure[open] .base-disclosure__arrow {
  transform: rotate(90deg);
}

.base-disclosure__content {
  padding: var(--space-1) var(--space-4) var(--space-4);
}

/* Paper has nothing to click, so it shows closed areas as well. */
@media print {
  .base-disclosure::details-content {
    content-visibility: visible;
  }

  .base-disclosure__arrow {
    display: none;
  }
}
</style>
