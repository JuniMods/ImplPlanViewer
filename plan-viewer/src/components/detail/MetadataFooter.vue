<script setup lang="ts">
import { computed } from 'vue'

import type { PlanMetadata, Repository } from '../../types'
import { formatDate, isHttpUrl } from '../../utils'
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

const planRecord = computed<Record<string, unknown>>(
  () => props.plan as unknown as Record<string, unknown>
)

const getStringField = (keys: string[]): string => {
  for (const key of keys) {
    const value = planRecord.value[key]

    if (typeof value === 'string') {
      const normalized = value.trim()
      if (normalized.length > 0) {
        return normalized
      }
    }
  }

  return ''
}

const sourcePath = computed(() => getStringField(['path', 'sourcePath', 'filePath']))

const sourceUrl = computed(() => {
  const direct = ['sourceUrl', 'sourceFileUrl', 'fileUrl', 'githubUrl', 'url', 'htmlUrl', 'rawUrl']
    .map((key) => getStringField([key]))
    .find(isHttpUrl)

  if (direct) {
    return direct
  }

  if (sourcePath.value) {
    return `${props.repository.htmlUrl}/blob/${props.repository.defaultBranch}/${sourcePath.value}`
  }

  return props.repository.htmlUrl
})

const createdDate = computed(
  () => formatDate(getStringField(['createdAt', 'created', 'firstCommitAt'])) || 'Unknown'
)

const updatedDate = computed(() => {
  const explicit = formatDate(getStringField(['updatedAt', 'lastUpdatedAt', 'date']))
  return explicit || formatDate(props.repository.updatedAt) || 'Unknown'
})

const generatedDate = computed(
  () =>
    formatDate(props.generatedAt || getStringField(['generatedAt', 'manifestGeneratedAt'])) ||
    'Unknown'
)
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
