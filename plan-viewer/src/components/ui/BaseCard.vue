<script setup lang="ts">
withDefaults(
  defineProps<{
    /** HTML element of the card. */
    as?: string
    padding?: 'none' | 'compact' | 'default'
  }>(),
  { as: 'section', padding: 'default' }
)
</script>

<template>
  <component :is="as" class="base-card" :class="`base-card--${padding}`">
    <slot />
  </component>
</template>

<style scoped>
.base-card {
  display: grid;
  /* Without the lower limit, long content would widen the page. */
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  box-shadow: var(--shadow-sm);
}

.base-card--none {
  padding: 0;
}

.base-card--compact {
  padding: var(--space-4);
}

.base-card--default {
  padding: var(--space-5);
}

/* Chromium prints grids that continue on the next page on top of each other. */
@media print {
  .base-card {
    display: block;
  }

  .base-card > :deep(* + *) {
    margin-top: var(--space-3);
  }
}
</style>
