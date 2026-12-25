<script setup lang="ts">
import { ref } from 'vue'

const model = defineModel<string>({ required: true })

const input = ref<HTMLInputElement | null>(null)

/** Focuses the field and selects its text, so typing replaces it. */
const focus = (): void => {
  input.value?.focus()
  input.value?.select()
}

defineExpose({ focus })
</script>

<template>
  <input ref="input" v-model="model" class="base-input" />
</template>

<style scoped>
.base-input {
  width: 100%;
  min-width: 0;
  height: 36px;
  border: 1px solid var(--color-border-input);
  border-radius: var(--radius-default);
  padding: 0 var(--space-3);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--text-body);
  text-overflow: ellipsis;
}

.base-input::placeholder {
  color: var(--color-text-muted);
  opacity: 1;
}

.base-input:hover:not(:disabled) {
  border-color: var(--color-primary);
}

.base-input:disabled {
  background: var(--color-surface-inset);
  color: var(--color-text-muted);
  cursor: not-allowed;
}
</style>
