<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

import type { PlanMetadata } from '../../types'
import { formatDate, formatPlanNumber, getTypeBadgeStyle, truncateText } from '../../utils'
import { splitMatches } from '../../utils/formatters/text'
import { splitScope } from '../../utils/parsers/scopeAreas'
import { BaseCard, BaseIcon } from '../ui'
import HighlightedText from './HighlightedText.vue'
import PlanBadge from './PlanBadge.vue'

const MAX_SCOPES = 2

const props = withDefaults(
  defineProps<{
    plan: PlanMetadata
    to?: RouteLocationRaw | null
    compact?: boolean
    /** Search text to mark in the card. */
    highlight?: string
  }>(),
  {
    to: null,
    compact: false,
    highlight: '',
  }
)

const title = computed(() => truncateText(props.plan.title, { maxChars: props.compact ? 64 : 88 }))

const objective = computed(
  () =>
    truncateText(props.plan.objectiveExcerpt, { maxChars: props.compact ? 90 : 130 }) ||
    'No objective summary available.'
)

const isFound = (scope: string): boolean =>
  splitMatches(scope, props.highlight).some(({ isMatch }) => isMatch)

const scopes = computed(() => {
  // Found scopes come first, so "+n" does not hide why the search shows this card.
  const all = splitScope(props.plan.scope).sort(
    (left, right) => Number(isFound(right)) - Number(isFound(left))
  )
  return {
    shown: (all.length > 0 ? all : ['']).slice(0, MAX_SCOPES),
    hiddenCount: Math.max(0, all.length - MAX_SCOPES),
  }
})

const dateLabel = computed(() => formatDate(props.plan.updatedAt) || 'Unknown date')

const warningCount = computed(() => props.plan.validationIssues.length)

const typeColorClass = computed(() => `plan-card--${getTypeBadgeStyle(props.plan.type).color}`)
</script>

<template>
  <BaseCard
    as="article"
    :padding="compact ? 'compact' : 'default'"
    class="plan-card"
    :class="[typeColorClass, { 'plan-card--linked': to }]"
    data-testid="plan-card"
  >
    <header class="plan-card__header">
      <p class="plan-card__number">
        <HighlightedText :text="formatPlanNumber(plan)" :query="highlight" />
      </p>
      <PlanBadge kind="type" :value="plan.type" :highlight="highlight" />
    </header>

    <h3 class="plan-card__title">
      <RouterLink v-if="to" :to="to" class="plan-card__link" data-testid="plan-card-link"
        ><HighlightedText :text="title" :query="highlight"
      /></RouterLink>
      <HighlightedText v-else :text="title" :query="highlight" />
    </h3>
    <p v-if="!plan.freeTextWithheld" class="plan-card__objective">
      <HighlightedText :text="objective" :query="highlight" />
    </p>

    <div class="plan-card__badges">
      <PlanBadge kind="priority" :value="plan.priority" :highlight="highlight" />
      <PlanBadge
        v-for="scope in scopes.shown"
        :key="scope"
        kind="scope"
        :value="truncateText(scope, { maxChars: 32 })"
        :highlight="highlight"
      />
      <span
        v-if="scopes.hiddenCount > 0"
        class="plan-card__more-scopes"
        data-testid="plan-card-more-scopes"
        >+{{ scopes.hiddenCount }}<span class="sr-only"> more scopes</span></span
      >
      <span v-if="warningCount > 0" class="plan-card__warnings" data-testid="plan-card-warnings"
        ><BaseIcon name="warning" />{{ warningCount }}
        {{ warningCount === 1 ? 'warning' : 'warnings' }}</span
      >
    </div>

    <div class="plan-card__progress">
      <div class="plan-card__progress-track" aria-hidden="true">
        <div
          class="plan-card__progress-fill"
          :style="{ width: `${plan.completionPercentage ?? 0}%` }"
        />
      </div>
      <span class="sr-only">Completion:</span>
      <span class="plan-card__progress-value">{{
        plan.completionPercentage === null ? 'Unknown' : `${plan.completionPercentage}%`
      }}</span>
    </div>

    <footer class="plan-card__meta">
      <span class="plan-card__repository">{{ plan.repository }}</span>
      <span class="plan-card__date">{{ dateLabel }}</span>
    </footer>
  </BaseCard>
</template>

<style scoped>
.plan-card {
  position: relative;
  align-content: start;
  height: 100%;
  border-left-width: 4px;
  transition:
    box-shadow var(--transition-normal),
    transform var(--transition-normal);
}

.plan-card--linked:hover,
.plan-card--linked:focus-within {
  box-shadow: var(--shadow-md);
  transform: translateY(-2px);
}

.plan-card__link,
.plan-card__link:hover {
  color: inherit;
}

/* Stretches the title link over the whole card. */
.plan-card__link::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: var(--radius-md);
}

.plan-card__link:focus-visible {
  outline: none;
}

.plan-card__link:focus-visible::after {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.plan-card__header,
.plan-card__meta,
.plan-card__progress {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.plan-card__number {
  color: var(--color-text-muted);
  font-weight: var(--font-weight-semibold);
  font-size: var(--text-caption);
  letter-spacing: var(--letter-spacing-wider);
}

.plan-card__title,
.plan-card__objective {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.plan-card__objective {
  color: var(--color-text-secondary);
  font-size: var(--text-body-small);
  line-height: var(--line-height-body-small);
  min-height: calc(var(--line-height-body-small) * 2);
}

.plan-card__more-scopes {
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
}

.plan-card__warnings {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
}

.plan-card__badges {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.plan-card__progress-track {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--radius-full);
  background: var(--color-border);
  overflow: hidden;
}

.plan-card__progress-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--color-primary);
  transition: width var(--transition-moderate);
}

.plan-card__progress-value {
  font-size: var(--text-caption);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-secondary);
  min-width: 40px;
  text-align: right;
}

.plan-card__repository,
.plan-card__date {
  font-size: var(--text-caption);
  line-height: var(--line-height-caption);
}

/* Never cut off: numbers repeat between repositories, and only the end of the name may differ. */
.plan-card__repository {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--color-text-secondary);
  font-weight: var(--font-weight-medium);
}

.plan-card__date {
  flex-shrink: 0;
  color: var(--color-text-muted);
}

.plan-card--plan-feature {
  border-left-color: var(--color-success);
}

.plan-card--plan-enhancement {
  border-left-color: var(--color-primary);
}

.plan-card--plan-bug {
  border-left-color: var(--color-error);
}

.plan-card--plan-refactor {
  border-left-color: var(--color-warning);
}

.plan-card--plan-chore,
.plan-card--grey {
  border-left-color: var(--color-border-input);
}

@media (prefers-reduced-motion: reduce) {
  .plan-card--linked:hover,
  .plan-card--linked:focus-within {
    transform: none;
  }
}
</style>
