<script setup lang="ts" generic="T extends string">
defineProps<{
  options: readonly { value: T; label: string }[]
}>()

const model = defineModel<T>({ required: true })
</script>

<template>
  <select v-model="model" class="base-select">
    <option v-for="{ value, label } in options" :key="value" :value="value">{{ label }}</option>
  </select>
</template>

<style scoped>
.base-select {
  min-width: 0;
  height: 36px;
  border: 1px solid var(--color-border-input);
  border-radius: var(--radius-default);
  padding: 0 var(--space-2);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--text-body);
  text-overflow: ellipsis;
}

.base-select:hover:not(:disabled) {
  border-color: var(--color-primary);
}

.base-select:disabled {
  background: var(--color-surface-inset);
  color: var(--color-text-muted);
  cursor: not-allowed;
}
</style>
