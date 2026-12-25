<script setup lang="ts">
import { computed } from 'vue'

import type { ChecklistItem } from '../../types'
import { summarizeChecklist } from '../../utils/parsers/checklist'
import { BaseCard } from '../ui'
import ChecklistState from './ChecklistState.vue'
import InlineMarkdown from './InlineMarkdown.vue'

const props = withDefaults(
  defineProps<{
    criteria?: ChecklistItem[]
    /** Criteria may be missing, so their share says nothing. */
    isProgressUnknown?: boolean
  }>(),
  {
    criteria: () => [],
  }
)

const summary = computed(() => {
  const result = summarizeChecklist(props.criteria)
  return props.isProgressUnknown ? { ...result, percentage: null } : result
})

const progressLabel = computed(() => {
  const { completed, total, percentage } = summary.value

  if (props.criteria.length === 0) {
    return 'No success criteria available yet.'
  }

  return percentage === null
    ? `${props.criteria.length} criteria, status unknown`
    : `${completed}/${total} criteria complete (${percentage}%)`
})
</script>

<template>
  <BaseCard class="success-criteria" data-testid="success-criteria">
    <header>
      <h2>Success Criteria</h2>
      <p class="success-criteria__progress" data-testid="success-criteria-progress">
        {{ progressLabel }}
      </p>
    </header>

    <div
      v-if="summary.percentage !== null"
      class="success-criteria__progressbar"
      role="progressbar"
      :aria-valuemin="0"
      :aria-valuemax="100"
      :aria-valuenow="summary.percentage"
      :aria-label="`Success criteria completion ${summary.percentage}%`"
      data-testid="success-criteria-progressbar"
    >
      <span
        class="success-criteria__progressbar-fill"
        :style="{ width: `${summary.percentage}%` }"
      />
    </div>

    <p
      v-if="criteria.length === 0"
      class="success-criteria__empty"
      data-testid="success-criteria-empty"
    >
      No success criteria defined.
    </p>

    <ul v-else class="success-criteria__list" data-testid="success-criteria-list">
      <li
        v-for="(criterion, index) in criteria"
        :key="index"
        class="success-criteria__item"
        :class="{ 'success-criteria__item--completed': criterion.completed }"
        data-testid="success-criteria-item"
      >
        <ChecklistState :completed="criterion.completed" />
        <InlineMarkdown
          class="success-criteria__item-text"
          :content="criterion.text || 'Untitled criterion'"
        />
      </li>
    </ul>
  </BaseCard>
</template>

<style scoped>
.success-criteria__progress,
.success-criteria__empty {
  color: var(--color-text-secondary);
}

.success-criteria__progressbar {
  height: 8px;
  border-radius: var(--radius-full);
  background: var(--color-border);
  overflow: hidden;
}

.success-criteria__progressbar-fill {
  display: block;
  height: 100%;
  background: var(--color-primary);
  transition: width var(--transition-moderate);
}

.success-criteria__list {
  padding: 0;
  list-style: none;
  display: grid;
  gap: var(--space-2);
}

.success-criteria__item {
  display: flex;
  gap: var(--space-2);
}

.success-criteria__item--completed .success-criteria__item-text {
  color: var(--color-text-secondary);
  text-decoration: line-through;
}

/* Same reason as in `BaseCard`. */
@media print {
  .success-criteria__list {
    display: block;
  }

  .success-criteria__item + .success-criteria__item {
    margin-top: var(--space-2);
  }
}
</style>
