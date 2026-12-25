<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import type { PlanMetadata, Repository } from '../../types'
import { getPlanLocation } from '../../utils'
import { BaseButton, BaseCard } from '../ui'

interface NavigationTarget {
  title: string
  to: RouteLocationRaw
}

const props = defineProps<{
  repository: Repository
  plans: PlanMetadata[]
  /** Position of the shown plan in `plans`, -1 if it is not part of the list. */
  currentIndex: number
}>()

const getTitle = (plan: PlanMetadata): string => {
  const title = (plan as PlanMetadata & { title?: unknown }).title
  return typeof title === 'string' && title.trim() ? title.trim() : 'Untitled plan'
}

const getTarget = (index: number): NavigationTarget | null => {
  const plan = props.currentIndex < 0 ? undefined : props.plans[index]
  const to = plan ? getPlanLocation(props.repository, props.plans, plan) : null
  return plan && to ? { title: getTitle(plan), to } : null
}

const previousPlan = computed(() => getTarget(props.currentIndex - 1))
const nextPlan = computed(() => getTarget(props.currentIndex + 1))

const positionLabel = computed(() => {
  const total = props.plans.length

  if (total === 0) {
    return 'No plans available'
  }

  if (props.currentIndex < 0) {
    return 'Plan not in current list'
  }

  return `Plan ${props.currentIndex + 1} of ${total}`
})
</script>

<template>
  <BaseCard
    as="nav"
    class="plan-navigation"
    aria-label="Plan navigation"
    data-testid="plan-navigation"
  >
    <div class="plan-navigation__controls">
      <BaseButton
        v-if="previousPlan"
        :title="previousPlan.title"
        :to="previousPlan.to"
        data-testid="plan-navigation-prev"
      >
        ← Prev: {{ previousPlan.title }}
      </BaseButton>
      <BaseButton v-else disabled data-testid="plan-navigation-prev-disabled">← Prev</BaseButton>

      <BaseButton
        v-if="nextPlan"
        :title="nextPlan.title"
        :to="nextPlan.to"
        data-testid="plan-navigation-next"
      >
        Next: {{ nextPlan.title }} →
      </BaseButton>
      <BaseButton v-else disabled data-testid="plan-navigation-next-disabled">Next →</BaseButton>
    </div>

    <p class="plan-navigation__meta" data-testid="plan-navigation-meta">
      {{ positionLabel }} · Use ← and → keys to navigate
    </p>
  </BaseCard>
</template>

<style scoped>
/* Each button gets up to half of the row. Longer titles are cut off. */
.plan-navigation__controls {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  justify-items: start;
  gap: var(--space-2);
}

.plan-navigation__controls > :last-child {
  justify-self: end;
}

.plan-navigation__meta {
  color: var(--color-text-secondary);
  font-size: var(--text-body-small);
}
</style>
