<script setup lang="ts">
import { ref } from 'vue'

import { loadPage } from '../../utils/loadPage'
import { BaseButton } from '../ui'

const props = withDefaults(
  defineProps<{
    /** Address to load. Without it, the current one. */
    target?: string
    label?: string
  }>(),
  { target: undefined, label: 'Reload page' }
)

const isOffline = ref(false)

const reload = (): void => {
  // Without a connection, the browser would replace the app with its own error page.
  isOffline.value = !navigator.onLine
  if (!isOffline.value) {
    loadPage(props.target)
  }
}
</script>

<template>
  <div class="reload-button">
    <BaseButton data-testid="reload-button" @click="reload">{{ label }}</BaseButton>
    <p class="reload-button__status" role="status">
      {{ isOffline ? 'You are offline. Connect to the internet first.' : '' }}
    </p>
  </div>
</template>

<style scoped>
.reload-button {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.reload-button__status {
  font-size: var(--text-body-small);
}
</style>
