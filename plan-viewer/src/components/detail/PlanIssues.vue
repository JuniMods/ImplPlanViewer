<script setup lang="ts">
import { BaseCard } from '../ui'

defineProps<{
  issues: string[]
}>()
</script>

<template>
  <BaseCard
    as="section"
    padding="compact"
    class="plan-issues"
    aria-labelledby="plan-issues-title"
    data-testid="plan-issues"
  >
    <h2 id="plan-issues-title" class="plan-issues__title">Parts of this plan could not be read</h2>
    <ul class="plan-issues__list">
      <li v-for="(issue, index) in issues" :key="index">{{ issue }}</li>
    </ul>
  </BaseCard>
</template>

<style scoped>
.plan-issues {
  border-color: var(--color-warning);
}

.plan-issues__title {
  font-size: var(--text-h4);
  line-height: var(--line-height-h4);
}

.plan-issues__list {
  color: var(--color-text-secondary);
  font-size: var(--text-body-small);
  overflow-wrap: anywhere;
}
</style>
