<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

import type { PlanMetadata, Repository } from '../../types'
import { getPlanLocation } from '../../utils'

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
  <nav class="plan-navigation" aria-label="Plan navigation" data-testid="plan-navigation">
    <div class="plan-navigation__controls">
      <RouterLink
        v-if="previousPlan"
        :to="previousPlan.to"
        class="plan-navigation__button"
        data-testid="plan-navigation-prev"
      >
        ← Prev: {{ previousPlan.title }}
      </RouterLink>
      <span
        v-else
        class="plan-navigation__button plan-navigation__button--disabled"
        data-testid="plan-navigation-prev-disabled"
      >
        ← Prev
      </span>

      <RouterLink
        v-if="nextPlan"
        :to="nextPlan.to"
        class="plan-navigation__button"
        data-testid="plan-navigation-next"
      >
        Next: {{ nextPlan.title }} →
      </RouterLink>
      <span
        v-else
        class="plan-navigation__button plan-navigation__button--disabled"
        data-testid="plan-navigation-next-disabled"
      >
        Next →
      </span>
    </div>

    <p class="plan-navigation__meta" data-testid="plan-navigation-meta">
      {{ positionLabel }} · Use ← and → keys to navigate
    </p>
  </nav>
</template>

<style scoped>
.plan-navigation {
  border: 1px solid var(--border);
  border-radius: 0.75rem;
  background: var(--bg);
  padding: 1rem;
  display: grid;
  gap: 0.65rem;
}

.plan-navigation__controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.6rem;
}

.plan-navigation__button {
  border: 1px solid var(--border);
  border-radius: 0.5rem;
  background: var(--bg);
  color: var(--text-h);
  padding: 0.4rem 0.7rem;
  text-decoration: none;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.plan-navigation__button--disabled {
  color: var(--text-m, var(--text));
  opacity: 0.65;
}

.plan-navigation__meta {
  margin: 0;
  color: var(--text-m, var(--text));
  font-size: 0.82rem;
}
</style>
