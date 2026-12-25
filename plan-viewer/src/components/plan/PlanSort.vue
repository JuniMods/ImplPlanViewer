<script setup lang="ts">
import { computed, useId } from 'vue'

import { usePlanList } from '../../composables'
import { PLAN_SORTS, type PlanSort } from '../../types'
import { BaseSelect } from '../ui'

const LABELS: Record<PlanSort, string> = {
  'updated-desc': 'Last updated, newest first',
  'updated-asc': 'Last updated, oldest first',
  'number-asc': 'Number, lowest first',
  'number-desc': 'Number, highest first',
  'priority-desc': 'Priority, highest first',
  'priority-asc': 'Priority, lowest first',
  'progress-desc': 'Progress, highest first',
  'progress-asc': 'Progress, lowest first',
}

const OPTIONS = PLAN_SORTS.map((value) => ({ value, label: LABELS[value] }))

const { options, update } = usePlanList()
const selectId = useId()

const sort = computed({
  get: () => options.value.sort,
  set: (value) => void update({ sort: value }),
})
</script>

<template>
  <div class="plan-sort">
    <label :for="selectId">Sort by</label>
    <BaseSelect :id="selectId" v-model="sort" :options="OPTIONS" data-testid="plan-sort" />
  </div>
</template>

<style scoped>
.plan-sort {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text-secondary);
}

@media print {
  .plan-sort {
    display: none;
  }
}
</style>
