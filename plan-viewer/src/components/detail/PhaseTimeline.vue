<script setup lang="ts">
import { computed } from 'vue'

import type { Phase } from '../../types'
import { BaseCard } from '../ui'
import InlineMarkdown from './InlineMarkdown.vue'

const props = withDefaults(
  defineProps<{
    phases?: Phase[]
  }>(),
  {
    phases: () => [],
  }
)

const totalSteps = computed(() =>
  props.phases.reduce((total, phase) => total + phase.steps.length, 0)
)

const completedSteps = computed(() =>
  props.phases.reduce(
    (total, phase) => total + phase.steps.filter((step) => step.completed).length,
    0
  )
)

const completionPercentage = computed(() =>
  totalSteps.value === 0 ? 0 : Math.round((completedSteps.value / totalSteps.value) * 100)
)

const progressLabel = computed(() =>
  totalSteps.value === 0
    ? 'No implementation steps available yet.'
    : `${completedSteps.value}/${totalSteps.value} steps complete (${completionPercentage.value}%)`
)
</script>

<template>
  <BaseCard class="phase-timeline" data-testid="phase-timeline">
    <header>
      <h2>Phase Timeline</h2>
      <p class="phase-timeline__progress" data-testid="phase-timeline-progress">
        {{ progressLabel }}
      </p>
    </header>

    <p v-if="phases.length === 0" class="phase-timeline__empty" data-testid="phase-timeline-empty">
      No phases defined.
    </p>

    <ol v-else class="phase-timeline__list" data-testid="phase-timeline-list">
      <li
        v-for="phase in phases"
        :key="`${phase.number}-${phase.name}`"
        class="phase-timeline__item"
        data-testid="phase-timeline-phase"
      >
        <article class="phase-timeline__card inset">
          <p class="phase-timeline__phase-label">Phase {{ phase.number }}</p>
          <h3>{{ phase.name || 'Untitled phase' }}</h3>
          <p class="phase-timeline__phase-summary">
            {{ phase.steps.filter((step) => step.completed).length }}/{{ phase.steps.length }} steps
            complete
          </p>

          <p v-if="phase.steps.length === 0" class="phase-timeline__step-empty">
            No steps defined.
          </p>

          <ul v-else class="phase-timeline__steps">
            <li
              v-for="step in phase.steps"
              :key="step.text"
              class="phase-timeline__step"
              data-testid="phase-timeline-step"
              :class="{ 'phase-timeline__step--completed': step.completed }"
            >
              <span class="phase-timeline__step-state" aria-hidden="true">{{
                step.completed ? '✓' : '○'
              }}</span>
              <InlineMarkdown :content="step.text" />
            </li>
          </ul>
        </article>
      </li>
    </ol>
  </BaseCard>
</template>

<style scoped>
.phase-timeline__progress,
.phase-timeline__phase-summary,
.phase-timeline__empty,
.phase-timeline__step-empty {
  color: var(--color-text-secondary);
}

.phase-timeline__list {
  list-style: none;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--space-4);
}

.phase-timeline__item {
  position: relative;
  min-width: 0;
  padding-top: var(--space-4);
}

/* Line and dot above each phase */
.phase-timeline__item::before {
  content: '';
  position: absolute;
  left: 0;
  right: calc(-1 * var(--space-4));
  top: 4px;
  height: 2px;
  background: var(--color-primary);
}

.phase-timeline__item:last-child::before {
  right: 0;
}

.phase-timeline__item::after {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  width: 10px;
  height: 10px;
  border-radius: var(--radius-full);
  background: var(--color-primary);
}

.phase-timeline__card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-2);
}

.phase-timeline__phase-label {
  color: var(--color-primary);
  font-size: var(--text-overline);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--letter-spacing-wider);
  text-transform: uppercase;
}

.phase-timeline__steps {
  padding: 0;
  list-style: none;
  display: grid;
  gap: var(--space-2);
}

.phase-timeline__step {
  display: flex;
  gap: var(--space-2);
}

.phase-timeline__step-state {
  color: var(--color-primary);
}

.phase-timeline__step--completed {
  color: var(--color-text-secondary);
  text-decoration: line-through;
}
</style>
