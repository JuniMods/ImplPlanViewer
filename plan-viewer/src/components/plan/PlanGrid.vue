<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import type { PlanMetadata } from '../../types'
import EmptyState from './EmptyState.vue'
import PlanCard from './PlanCard.vue'

const props = withDefaults(
  defineProps<{
    plans: PlanMetadata[]
    getPlanLink?: (plan: PlanMetadata) => RouteLocationRaw | null
    compact?: boolean
    /** Search text to mark in the cards. */
    highlight?: string
    emptyTitle?: string
    emptyMessage?: string
    showClearFilters?: boolean
  }>(),
  {
    getPlanLink: () => null,
    compact: false,
    highlight: '',
    emptyTitle: '',
    emptyMessage: '',
    showClearFilters: false,
  }
)

const emit = defineEmits<{
  'clear-filters': []
}>()

const hasPlans = computed(() => props.plans.length > 0)

const onClearFilters = (): void => {
  emit('clear-filters')
}
</script>

<template>
  <section class="plan-grid" data-testid="plan-grid">
    <ul v-if="hasPlans" class="plan-grid__list" role="list">
      <li v-for="plan in plans" :key="`${plan.repository} ${plan.id}`" class="plan-grid__item">
        <PlanCard :plan="plan" :to="getPlanLink(plan)" :compact="compact" :highlight="highlight" />
      </li>
    </ul>
    <EmptyState
      v-else
      :filtered="showClearFilters"
      :title="emptyTitle"
      :message="emptyMessage"
      @clear="onClearFilters"
    >
      <slot name="empty" />
    </EmptyState>
  </section>
</template>

<style scoped>
.plan-grid {
  width: 100%;
}

.plan-grid__list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
}

@media (min-width: 1280px) {
  .plan-grid__list {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.plan-grid__item {
  min-width: 0;
  break-inside: avoid;
}
</style>
