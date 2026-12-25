<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { useMarkdown, useMarkdownHtml } from '../../composables'
import type { ProposedChange } from '../../types'
import { BaseDisclosure } from '../ui'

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
</script>

<template>
  <article class="ai-intent-card" data-testid="ai-intent-card">
    <BaseDisclosure v-model:open="isOpen">
      <template #summary>
        <h3 class="ai-intent-card__heading" data-testid="ai-intent-card-summary">
          {{ index + 1 }}. {{ headingText }}
        </h3>
        <span v-if="emoji">{{ emoji }}</span>
      </template>

      <div class="ai-intent-card__content">
        <section
          v-if="normalizedWhat || !normalizedDetails"
          class="ai-intent-card__section"
          data-testid="ai-intent-what"
        >
          <h4 class="ai-intent-card__label">What</h4>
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
          <h4 class="ai-intent-card__label">Why</h4>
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
          <h4 class="ai-intent-card__label">How</h4>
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
          <h4 class="ai-intent-card__label">Details</h4>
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
    </BaseDisclosure>
  </article>
</template>

<style scoped>
.ai-intent-card {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.ai-intent-card__heading {
  min-width: 0;
  font-size: var(--text-h4);
  line-height: var(--line-height-h4);
}

.ai-intent-card__content {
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

/* A third of the paper is too narrow for tables. No grids for the same reason as in `BaseCard`. */
@media print {
  .ai-intent-card__content,
  .ai-intent-card__section {
    display: block;
  }

  .ai-intent-card__section + .ai-intent-card__section {
    margin-top: var(--space-3);
  }

  .ai-intent-card__label {
    margin-bottom: var(--space-2);
  }
}
</style>
