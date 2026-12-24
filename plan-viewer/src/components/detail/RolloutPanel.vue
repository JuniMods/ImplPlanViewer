<script setup lang="ts">
import { computed } from 'vue'

import { useMarkdown, useMarkdownHtml } from '../../composables'
import { BaseCard } from '../ui'

const props = withDefaults(
  defineProps<{
    plan?: string
  }>(),
  {
    plan: '',
  }
)

const { render } = useMarkdown()

const normalizedPlan = computed(() => props.plan.trim())
const hasPlan = computed(() => normalizedPlan.value.length > 0)

const fallbackMessage = computed(() =>
  hasPlan.value ? normalizedPlan.value : 'No rollout plan provided yet.'
)

const { html: rolloutHtml, error: renderError } = useMarkdownHtml(render, normalizedPlan)
</script>

<template>
  <BaseCard class="rollout-panel" data-testid="rollout-panel">
    <header>
      <h2>Rollout</h2>
      <p class="rollout-panel__subtitle">
        Deployment and release safeguards for this implementation.
      </p>
    </header>

    <!-- eslint-disable vue/no-v-html -->
    <div
      v-if="rolloutHtml && !renderError"
      class="inset markdown"
      data-testid="rollout-panel-content"
      v-html="rolloutHtml"
    />
    <!-- eslint-enable vue/no-v-html -->
    <p v-else class="inset rollout-panel__fallback" data-testid="rollout-panel-fallback">
      {{ fallbackMessage }}
    </p>
  </BaseCard>
</template>

<style scoped>
.rollout-panel__subtitle,
.rollout-panel__fallback {
  color: var(--color-text-secondary);
}
</style>
