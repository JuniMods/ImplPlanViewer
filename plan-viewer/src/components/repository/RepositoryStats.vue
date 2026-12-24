<script setup lang="ts">
import { computed } from 'vue'

import type { Repository } from '../../types'
import { formatDate } from '../../utils'

const props = defineProps<{
  repository: Repository | null
}>()

const hasRepository = computed(() => props.repository !== null)

const planCount = computed(() => Math.max(0, Math.trunc(props.repository?.planCount ?? 0)))

const lastUpdated = computed(() => formatDate(props.repository?.updatedAt))
</script>

<template>
  <section class="repository-stats" data-testid="repository-stats">
    <template v-if="hasRepository && repository">
      <dl class="repository-stats__items">
        <div class="repository-stats__item">
          <dt>Plans</dt>
          <dd>{{ planCount }}</dd>
        </div>
        <div class="repository-stats__item">
          <dt>Last updated</dt>
          <dd>{{ lastUpdated || 'Unknown' }}</dd>
        </div>
      </dl>
    </template>

    <p v-else class="repository-stats__empty">No repository selected.</p>
  </section>
</template>

<style scoped>
.repository-stats {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-default);
  padding: 0 var(--space-3);
  background: var(--color-surface);
  font-size: var(--text-caption);
}

.repository-stats__items {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
}

.repository-stats__item {
  display: inline-flex;
  align-items: baseline;
  gap: var(--space-1);
}

.repository-stats__item dt,
.repository-stats__empty {
  color: var(--color-text-secondary);
}

.repository-stats__item dd {
  font-weight: var(--font-weight-semibold);
}
</style>
