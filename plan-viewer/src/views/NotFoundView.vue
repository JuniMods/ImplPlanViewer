<script setup lang="ts">
import { RouterLink } from 'vue-router'

import { BaseCard } from '../components/ui'
</script>

<template>
  <BaseCard class="not-found-view" data-testid="not-found-view">
    <h1>404 — Page not found</h1>
    <p class="not-found-view__copy">The page you requested does not exist.</p>
    <RouterLink :to="{ name: 'home' }" data-testid="not-found-home-link"
      >← Back to plans</RouterLink
    >
  </BaseCard>
</template>

<style scoped>
.not-found-view__copy {
  color: var(--color-text-secondary);
}
</style>
