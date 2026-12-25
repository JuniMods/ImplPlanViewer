<script setup lang="ts">
import { computed } from 'vue'

import type { PlanMetadata, Repository } from '../../types'
import { formatDate, getPlanSourceUrl } from '../../utils'
import { BaseCard } from '../ui'

const props = withDefaults(
  defineProps<{
    plan: PlanMetadata
    repository: Repository
    generatedAt?: string
  }>(),
  {
    generatedAt: '',
  }
)

const sourceUrl = computed(() => getPlanSourceUrl(props.plan, props.repository))
const createdDate = computed(() => formatDate(props.plan.createdAt) || 'Unknown')
const updatedDate = computed(() => formatDate(props.plan.updatedAt) || 'Unknown')
const generatedDate = computed(() => formatDate(props.generatedAt) || 'Unknown')
</script>

<template>
  <BaseCard as="footer" class="metadata-footer" data-testid="metadata-footer">
    <h2>Metadata</h2>

    <dl class="metadata-footer__list">
      <div class="metadata-footer__row">
        <dt>Source URL</dt>
        <dd>
          <a
            :href="sourceUrl"
            target="_blank"
            rel="noreferrer noopener"
            data-testid="metadata-footer-source-url"
          >
            {{ sourceUrl }}
          </a>
        </dd>
      </div>

      <div class="metadata-footer__row">
        <dt>Created</dt>
        <dd data-testid="metadata-footer-created">{{ createdDate }}</dd>
      </div>

      <div class="metadata-footer__row">
        <dt>Updated</dt>
        <dd data-testid="metadata-footer-updated">{{ updatedDate }}</dd>
      </div>

      <div class="metadata-footer__row">
        <dt>Generated</dt>
        <dd data-testid="metadata-footer-generated">{{ generatedDate }}</dd>
      </div>
    </dl>
  </BaseCard>
</template>

<style scoped>
.metadata-footer__list {
  display: grid;
  gap: var(--space-2);
}

.metadata-footer__row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  gap: var(--space-2);
}

.metadata-footer__row dt {
  color: var(--color-text-secondary);
  font-weight: var(--font-weight-medium);
}

.metadata-footer__row dd {
  overflow-wrap: anywhere;
}
</style>
