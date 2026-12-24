<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import { BaseCard } from '../components/ui'

const route = useRoute()

const detailMessage = computed(() => {
  const message = route.query.message
  return typeof message === 'string' && message.trim().length > 0 ? message.trim() : null
})
</script>

<template>
  <BaseCard class="error-view" data-testid="error-view">
    <h1>Something went wrong</h1>
    <p class="error-view__copy">
      The viewer could not load required data or encountered an unexpected application error.
    </p>
    <p v-if="detailMessage" class="error-view__details" data-testid="error-view-details">
      {{ detailMessage }}
    </p>
    <RouterLink :to="{ name: 'home' }" data-testid="error-view-home-link"
      >← Back to plans</RouterLink
    >
  </BaseCard>
</template>

<style scoped>
.error-view__copy {
  color: var(--color-text-secondary);
}

.error-view__details {
  border-radius: var(--radius-sm);
  padding: var(--space-2) var(--space-3);
  background: var(--color-error-tint);
  color: var(--color-on-error-tint);
  font-family: var(--font-mono);
  font-size: var(--text-code);
  overflow-wrap: anywhere;
}
</style>
