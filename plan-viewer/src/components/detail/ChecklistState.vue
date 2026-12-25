<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  /** `null` if the status is unknown. */
  completed: boolean | null
}>()

const state = computed(() => {
  if (props.completed === null) {
    return { symbol: '–', label: 'Status unknown:' }
  }

  return props.completed ? { symbol: '✓', label: 'Done:' } : { symbol: '○', label: 'Open:' }
})
</script>

<template>
  <span class="checklist-state">
    <span aria-hidden="true">{{ state.symbol }}</span>
    <span class="sr-only">{{ state.label }}</span>
  </span>
</template>

<style scoped>
.checklist-state {
  position: relative;
  flex-shrink: 0;
  width: 14px;
  color: var(--color-primary);
}
</style>
