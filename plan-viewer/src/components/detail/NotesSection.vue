<script setup lang="ts">
import { computed, ref } from 'vue'

import { useMarkdown, useMarkdownHtml } from '../../composables'
import { BaseCard } from '../ui'

const props = withDefaults(
  defineProps<{
    notes?: string
  }>(),
  {
    notes: '',
  }
)

const { render } = useMarkdown()

const isOpen = ref(false)

const normalizedNotes = computed(() => props.notes.trim())
const hasNotes = computed(() => normalizedNotes.value.length > 0)

const fallbackMessage = computed(() =>
  hasNotes.value ? normalizedNotes.value : 'No additional notes provided yet.'
)

const { html: notesHtml, error: renderError } = useMarkdownHtml(render, normalizedNotes)

const onToggle = (event: Event): void => {
  const details = event.currentTarget
  if (details instanceof HTMLDetailsElement) {
    isOpen.value = details.open
  }
}
</script>

<template>
  <BaseCard class="notes-section" data-testid="notes-section">
    <details :open="isOpen" @toggle="onToggle">
      <summary class="notes-section__summary" data-testid="notes-section-summary">Notes</summary>

      <!-- eslint-disable vue/no-v-html -->
      <div
        v-if="notesHtml && !renderError"
        class="notes-section__content inset markdown"
        data-testid="notes-section-content"
        v-html="notesHtml"
      />
      <!-- eslint-enable vue/no-v-html -->
      <p
        v-else
        class="notes-section__content notes-section__fallback inset"
        data-testid="notes-section-fallback"
      >
        {{ fallbackMessage }}
      </p>
    </details>
  </BaseCard>
</template>

<style scoped>
.notes-section__summary {
  list-style: none;
  cursor: pointer;
  font-size: var(--text-h2);
  font-weight: var(--font-weight-semibold);
  line-height: var(--line-height-h2);
}

.notes-section__summary::-webkit-details-marker {
  display: none;
}

.notes-section__content {
  margin-top: var(--space-3);
}

.notes-section__fallback {
  color: var(--color-text-secondary);
}
</style>
