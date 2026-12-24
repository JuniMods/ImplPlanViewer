<script setup lang="ts">
import { computed } from 'vue'

import { useMarkdown, useMarkdownHtml } from '../../composables'
import { BaseCard } from '../ui'

const props = withDefaults(
  defineProps<{
    strategy?: string
  }>(),
  {
    strategy: '',
  }
)

const { render } = useMarkdown()

const normalizedStrategy = computed(() => props.strategy.trim())
const hasStrategy = computed(() => normalizedStrategy.value.length > 0)

const fallbackMessage = computed(() =>
  hasStrategy.value ? normalizedStrategy.value : 'No testing strategy provided yet.'
)

const { html: strategyHtml, error: renderError } = useMarkdownHtml(render, normalizedStrategy)
</script>

<template>
  <BaseCard class="testing-panel" data-testid="testing-panel">
    <header>
      <h2>Testing Strategy</h2>
      <p class="testing-panel__subtitle">
        Validation and integration checks for this implementation.
      </p>
    </header>

    <!-- eslint-disable vue/no-v-html -->
    <div
      v-if="strategyHtml && !renderError"
      class="inset markdown"
      data-testid="testing-panel-content"
      v-html="strategyHtml"
    />
    <!-- eslint-enable vue/no-v-html -->
    <p v-else class="inset testing-panel__fallback" data-testid="testing-panel-fallback">
      {{ fallbackMessage }}
    </p>
  </BaseCard>
</template>

<style scoped>
.testing-panel__subtitle,
.testing-panel__fallback {
  color: var(--color-text-secondary);
}
</style>
