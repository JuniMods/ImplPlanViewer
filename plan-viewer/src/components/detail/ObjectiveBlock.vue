<script setup lang="ts">
import { computed } from 'vue'

import { useMarkdown, useMarkdownHtml } from '../../composables'
import { BaseCard } from '../ui'

const props = defineProps<{
  objective: string
  currentState?: string
}>()

const { render } = useMarkdown()

const normalizedObjective = computed(() => props.objective.trim())
const normalizedCurrentState = computed(() => (props.currentState ?? '').trim())

const hasCurrentState = computed(() => normalizedCurrentState.value.length > 0)

const objectiveFallback = computed(
  () => normalizedObjective.value || 'No problem/objective details available.'
)

const { html: objectiveHtml, error: objectiveError } = useMarkdownHtml(render, normalizedObjective)
const { html: currentStateHtml, error: currentStateError } = useMarkdownHtml(
  render,
  normalizedCurrentState
)
</script>

<template>
  <BaseCard class="objective-block" data-testid="objective-block">
    <h2>Problem / Objective</h2>

    <!-- eslint-disable vue/no-v-html -->
    <div
      v-if="objectiveHtml && !objectiveError"
      class="inset markdown"
      data-testid="objective-content"
      v-html="objectiveHtml"
    />
    <p v-else class="inset objective-block__fallback" data-testid="objective-content-fallback">
      {{ objectiveFallback }}
    </p>

    <section
      v-if="hasCurrentState"
      class="objective-block__current-state"
      data-testid="current-state-block"
    >
      <h3>Current State</h3>

      <div
        v-if="currentStateHtml && !currentStateError"
        class="inset markdown"
        data-testid="current-state-content"
        v-html="currentStateHtml"
      />
      <!-- eslint-enable vue/no-v-html -->
      <p
        v-else
        class="inset objective-block__fallback"
        data-testid="current-state-content-fallback"
      >
        {{ normalizedCurrentState }}
      </p>
    </section>
  </BaseCard>
</template>

<style scoped>
.objective-block__current-state {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-2);
}

.objective-block__fallback {
  color: var(--color-text-secondary);
}
</style>
