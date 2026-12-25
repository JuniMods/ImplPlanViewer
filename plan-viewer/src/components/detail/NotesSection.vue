<script setup lang="ts">
import { computed } from 'vue'

import { useMarkdown, useMarkdownHtml } from '../../composables'
import { BaseCard, BaseDisclosure } from '../ui'

const props = withDefaults(
  defineProps<{
    notes?: string
  }>(),
  {
    notes: '',
  }
)

const { render } = useMarkdown()

const normalizedNotes = computed(() => props.notes.trim())
const hasNotes = computed(() => normalizedNotes.value.length > 0)

const fallbackMessage = computed(() =>
  hasNotes.value ? normalizedNotes.value : 'No additional notes provided yet.'
)

const { html: notesHtml, error: renderError } = useMarkdownHtml(render, normalizedNotes)
</script>

<template>
  <BaseCard padding="none" class="notes-section" data-testid="notes-section">
    <BaseDisclosure>
      <template #summary>
        <h2 data-testid="notes-section-summary">Notes</h2>
      </template>

      <!-- eslint-disable vue/no-v-html -->
      <div
        v-if="notesHtml && !renderError"
        class="inset markdown"
        data-testid="notes-section-content"
        v-html="notesHtml"
      />
      <!-- eslint-enable vue/no-v-html -->
      <p v-else class="notes-section__fallback inset" data-testid="notes-section-fallback">
        {{ fallbackMessage }}
      </p>
    </BaseDisclosure>
  </BaseCard>
</template>

<style scoped>
.notes-section__fallback {
  color: var(--color-text-secondary);
}
</style>
