<script setup lang="ts">
import { computed } from 'vue'

import type { Criterion } from '../../types'
import { BaseCard } from '../ui'
import InlineMarkdown from './InlineMarkdown.vue'

const props = withDefaults(
  defineProps<{
    criteria?: Criterion[]
  }>(),
  {
    criteria: () => [],
  }
)

const totalCriteria = computed(() => props.criteria.length)

const completedCriteria = computed(
  () => props.criteria.filter((criterion) => criterion.completed).length
)

const completionPercentage = computed(() =>
  totalCriteria.value === 0 ? 0 : Math.round((completedCriteria.value / totalCriteria.value) * 100)
)

const progressLabel = computed(() =>
  totalCriteria.value === 0
    ? 'No success criteria available yet.'
    : `${completedCriteria.value}/${totalCriteria.value} criteria complete (${completionPercentage.value}%)`
)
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
      class="success-criteria__progressbar"
      role="progressbar"
      :aria-valuemin="0"
      :aria-valuemax="100"
      :aria-valuenow="completionPercentage"
      :aria-label="`Success criteria completion ${completionPercentage}%`"
      data-testid="success-criteria-progressbar"
    >
      <span
        class="success-criteria__progressbar-fill"
        :style="{ width: `${completionPercentage}%` }"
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
        v-for="criterion in criteria"
        :key="criterion.text"
        class="success-criteria__item"
        :class="{ 'success-criteria__item--completed': criterion.completed }"
        data-testid="success-criteria-item"
      >
        <span class="success-criteria__item-state" aria-hidden="true">
          {{ criterion.completed ? '✓' : '○' }}
        </span>
        <InlineMarkdown :content="criterion.text || 'Untitled criterion'" />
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

.success-criteria__item-state {
  color: var(--color-primary);
}

.success-criteria__item--completed {
  color: var(--color-text-secondary);
  text-decoration: line-through;
}
</style>
