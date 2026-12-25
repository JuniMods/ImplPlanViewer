<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import ReloadButton from '../components/common/ReloadButton.vue'
import { BaseCard } from '../components/ui'
import type { AppError } from '../stores'

const props = defineProps<{
  error: AppError
}>()

const TEXTS: Record<AppError['kind'], { title: string; message: string }> = {
  load: {
    title: 'The page could not be loaded',
    message: 'A part of the app did not arrive. Check your connection and try again.',
  },
  data: {
    title: 'The plans could not be loaded',
    message: 'This version of the site was built without a valid list of repositories.',
  },
  unexpected: {
    title: 'Something went wrong',
    message: 'The app ran into an unexpected problem. Try again or go back to the plans.',
  },
}

const texts = computed(() => TEXTS[props.error.kind])
</script>

<template>
  <BaseCard class="error-view" data-testid="error-view">
    <div class="error-view__message" role="alert">
      <h1>{{ texts.title }}</h1>
      <p class="error-view__copy">{{ texts.message }}</p>
    </div>
    <ul v-if="error.details?.length" class="error-view__details" data-testid="error-view-details">
      <li v-for="detail in error.details" :key="detail">{{ detail }}</li>
    </ul>
    <p v-if="error.kind === 'data'" class="error-view__copy">
      In a local copy, <code>npm run data:demo</code> creates example plans.
    </p>
    <ReloadButton label="Try again" :target="error.target" />
    <RouterLink
      v-if="error.kind !== 'data'"
      :to="{ name: 'home' }"
      data-testid="error-view-home-link"
      >← Back to plans</RouterLink
    >
  </BaseCard>
</template>

<style scoped>
.error-view__message {
  display: grid;
  gap: var(--space-3);
}

.error-view__copy {
  color: var(--color-text-secondary);
}

.error-view__details {
  border-radius: var(--radius-sm);
  padding: var(--space-2) var(--space-3);
  list-style: none;
  background: var(--color-error-tint);
  color: var(--color-on-error-tint);
  font-family: var(--font-mono);
  font-size: var(--text-code);
  overflow-wrap: anywhere;
}
</style>
