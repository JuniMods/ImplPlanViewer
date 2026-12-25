<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { useMarkdown, useMarkdownHtml } from '../../composables'
import type { ProposedChange } from '../../types'

const props = defineProps<{
  change: ProposedChange
  index: number
}>()

const { render } = useMarkdown()

const normalizedHeading = computed(() => props.change.heading.trim())
const headingText = computed(() => normalizedHeading.value || 'Change Area')
const emoji = computed(() => props.change.emoji?.trim() ?? '')

const normalizedWhat = computed(() => props.change.what.trim())
const normalizedWhy = computed(() => props.change.why.trim())
const normalizedHow = computed(() => props.change.how.trim())
const normalizedDetails = computed(() => props.change.details?.trim() ?? '')

const { html: whatHtml, error: whatError } = useMarkdownHtml(render, normalizedWhat)
const { html: whyHtml, error: whyError } = useMarkdownHtml(render, normalizedWhy)
const { html: howHtml, error: howError } = useMarkdownHtml(render, normalizedHow)
const { html: detailsHtml, error: detailsError } = useMarkdownHtml(render, normalizedDetails)
const isOpen = ref(props.index === 0)

watch(
  () => props.index,
  (nextIndex) => {
    isOpen.value = nextIndex === 0
  }
)

const onToggle = (event: Event): void => {
  const details = event.currentTarget
  if (details instanceof HTMLDetailsElement) {
    isOpen.value = details.open
  }
}
</script>

<template>
  <article class="ai-intent-card" data-testid="ai-intent-card">
    <details class="ai-intent-card__panel" :open="isOpen" @toggle="onToggle">
      <summary class="ai-intent-card__summary" data-testid="ai-intent-card-summary">
        <span class="ai-intent-card__heading">{{ index + 1 }}. {{ headingText }}</span>
        <span v-if="emoji">{{ emoji }}</span>
      </summary>

      <div class="ai-intent-card__content">
        <section
          v-if="normalizedWhat || !normalizedDetails"
          class="ai-intent-card__section"
          data-testid="ai-intent-what"
        >
          <h3 class="ai-intent-card__label">What</h3>
          <!-- eslint-disable vue/no-v-html -->
          <div
            v-if="whatHtml && !whatError"
            class="inset markdown"
            data-testid="ai-intent-what-content"
            v-html="whatHtml"
          />
          <!-- eslint-enable vue/no-v-html -->
          <p v-else class="inset ai-intent-card__fallback">
            {{ normalizedWhat || 'No details provided.' }}
          </p>
        </section>

        <section
          v-if="normalizedWhy || !normalizedDetails"
          class="ai-intent-card__section"
          data-testid="ai-intent-why"
        >
          <h3 class="ai-intent-card__label">Why</h3>
          <!-- eslint-disable vue/no-v-html -->
          <div
            v-if="whyHtml && !whyError"
            class="inset markdown"
            data-testid="ai-intent-why-content"
            v-html="whyHtml"
          />
          <!-- eslint-enable vue/no-v-html -->
          <p v-else class="inset ai-intent-card__fallback">
            {{ normalizedWhy || 'No details provided.' }}
          </p>
        </section>

        <section
          v-if="normalizedHow || !normalizedDetails"
          class="ai-intent-card__section"
          data-testid="ai-intent-how"
        >
          <h3 class="ai-intent-card__label">How</h3>
          <!-- eslint-disable vue/no-v-html -->
          <div
            v-if="howHtml && !howError"
            class="inset markdown"
            data-testid="ai-intent-how-content"
            v-html="howHtml"
          />
          <!-- eslint-enable vue/no-v-html -->
          <p v-else class="inset ai-intent-card__fallback">
            {{ normalizedHow || 'No details provided.' }}
          </p>
        </section>

        <section
          v-if="normalizedDetails"
          class="ai-intent-card__section ai-intent-card__section--wide"
          data-testid="ai-intent-details"
        >
          <h3 class="ai-intent-card__label">Details</h3>
          <!-- eslint-disable vue/no-v-html -->
          <div
            v-if="detailsHtml && !detailsError"
            class="inset markdown"
            data-testid="ai-intent-details-content"
            v-html="detailsHtml"
          />
          <!-- eslint-enable vue/no-v-html -->
          <p v-else class="inset ai-intent-card__fallback">
            {{ normalizedDetails }}
          </p>
        </section>
      </div>
    </details>
  </article>
</template>

<style scoped>
.ai-intent-card {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.ai-intent-card__panel {
  padding: var(--space-3) var(--space-4);
}

.ai-intent-card__summary {
  list-style: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.ai-intent-card__summary::-webkit-details-marker {
  display: none;
}

.ai-intent-card__heading {
  font-size: var(--text-h4);
  font-weight: var(--font-weight-semibold);
}

.ai-intent-card__content {
  margin-top: var(--space-3);
  display: grid;
  gap: var(--space-3);
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.ai-intent-card__section {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: var(--space-2);
}

.ai-intent-card__section--wide {
  grid-column: 1 / -1;
}

.ai-intent-card__label {
  font-size: var(--text-body-small);
  line-height: var(--line-height-body-small);
}

.ai-intent-card__fallback {
  color: var(--color-text-secondary);
}
</style>
