<script setup lang="ts">
import { computed } from 'vue'

import type { Phase } from '../../types'
import { summarizeChecklist } from '../../utils/parsers/checklist'
import { BaseCard } from '../ui'
import ChecklistState from './ChecklistState.vue'
import InlineMarkdown from './InlineMarkdown.vue'

const props = withDefaults(
  defineProps<{
    phases?: Phase[]
    /** Steps may be missing, so their share says nothing. */
    isProgressUnknown?: boolean
  }>(),
  {
    phases: () => [],
  }
)

const progressLabel = computed(() => {
  const steps = props.phases.flatMap((phase) => phase.steps)
  const { completed, total, percentage } = summarizeChecklist(steps)

  if (steps.length === 0) {
    return 'No implementation steps available yet.'
  }

  return percentage === null || props.isProgressUnknown
    ? `${steps.length} steps, status unknown`
    : `${completed}/${total} steps complete (${percentage}%)`
})

const getStatus = (percentage: number | null): string => {
  switch (percentage) {
    case null:
      return 'unknown'
    case 0:
      return 'open'
    case 100:
      return 'done'
    default:
      return 'partial'
  }
}

const phaseItems = computed(() =>
  props.phases.map((phase) => {
    const { completed, total, percentage: share } = summarizeChecklist(phase.steps)
    const percentage = props.isProgressUnknown ? null : share

    return {
      phase,
      status: getStatus(percentage),
      summary:
        percentage === null
          ? 'Status unknown'
          : `${completed}/${total} steps complete (${percentage}%)`,
    }
  })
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
        v-for="({ phase, status, summary }, phaseIndex) in phaseItems"
        :key="phaseIndex"
        class="phase-timeline__item"
        :class="`phase-timeline__item--${status}`"
        data-testid="phase-timeline-phase"
      >
        <article class="phase-timeline__card inset">
          <p class="phase-timeline__phase-label">Phase {{ phase.number }}</p>
          <h3>{{ phase.name || 'Untitled phase' }}</h3>
          <p class="phase-timeline__phase-summary">
            {{ summary }}
          </p>

          <p v-if="phase.steps.length === 0" class="phase-timeline__step-empty">
            No steps defined.
          </p>

          <ul v-else class="phase-timeline__steps">
            <li
              v-for="(step, stepIndex) in phase.steps"
              :key="stepIndex"
              class="phase-timeline__step"
              data-testid="phase-timeline-step"
              :class="{ 'phase-timeline__step--completed': step.completed }"
            >
              <ChecklistState :completed="step.completed" />
              <InlineMarkdown class="phase-timeline__step-text" :content="step.text" />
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
  background: var(--color-border-strong);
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
  border: 2px solid var(--color-border-input);
  border-radius: var(--radius-full);
  background: var(--color-surface);
}

.phase-timeline__item--unknown::after {
  border-style: dotted;
}

.phase-timeline__item--partial::after {
  border-color: var(--color-primary);
}

.phase-timeline__item--done::after {
  border-color: var(--color-success);
  background: var(--color-success);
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

.phase-timeline__step--completed .phase-timeline__step-text {
  color: var(--color-text-secondary);
  text-decoration: line-through;
}

/* Same reason as in `BaseCard`. */
@media print {
  .phase-timeline__steps {
    display: block;
  }

  .phase-timeline__step + .phase-timeline__step {
    margin-top: var(--space-2);
  }
}
</style>
