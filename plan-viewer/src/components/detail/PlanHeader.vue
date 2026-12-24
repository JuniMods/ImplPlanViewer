<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import type { PlanMetadata, Repository } from '../../types'
import { getRepositoryLocation, isHttpUrl } from '../../utils'
import PlanBadge from '../plan/PlanBadge.vue'
import { BaseButton, BaseCard } from '../ui'

const props = defineProps<{
  plan: PlanMetadata
  repository: Repository
}>()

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

    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value)
    }
  }

  return ''
}

const planNumber = computed(() => {
  const raw = getStringField(['number', 'planNumber', 'id'])

  if (!raw) {
    return '#---'
  }

  if (/^\d+$/u.test(raw)) {
    return `#${raw.padStart(3, '0')}`
  }

  return raw.startsWith('#') ? raw : `#${raw}`
})

const planTitle = computed(() => getStringField(['title', 'name']) || 'Untitled plan')

const scopeValues = computed(() => {
  const tokens = props.plan.scope
    .split(/[,;|]/u)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)

  return tokens.length > 0 ? [...new Set(tokens)] : ['Unknown Scope']
})

const sourcePath = computed(() => getStringField(['path', 'sourcePath', 'filePath']))

const sourceUrl = computed(() => {
  const direct = ['sourceUrl', 'sourceFileUrl', 'fileUrl', 'githubUrl', 'url', 'htmlUrl']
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

const sourceLabel = computed(() => (sourcePath.value ? 'GitHub file' : 'Repository'))

const copyState = ref<'idle' | 'copied' | 'failed'>('idle')

const copyLink = async (): Promise<void> => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || !navigator.clipboard) {
    copyState.value = 'failed'
    return
  }

  try {
    await navigator.clipboard.writeText(window.location.href)
    copyState.value = 'copied'
  } catch {
    copyState.value = 'failed'
  }
}
</script>

<template>
  <BaseCard as="header" class="plan-header" data-testid="plan-header">
    <div class="plan-header__top-row">
      <RouterLink :to="getRepositoryLocation(repository)" data-testid="plan-header-back"
        >← Back to Index</RouterLink
      >

      <div class="plan-header__actions">
        <BaseButton data-testid="plan-header-copy" @click="copyLink">Copy Link</BaseButton>
        <BaseButton
          :href="sourceUrl"
          target="_blank"
          rel="noreferrer noopener"
          data-testid="plan-header-source"
        >
          {{ sourceLabel }}
        </BaseButton>
      </div>
    </div>

    <nav class="plan-header__breadcrumb" aria-label="Plan breadcrumb">
      <a
        :href="repository.htmlUrl"
        target="_blank"
        rel="noreferrer noopener"
        data-testid="plan-header-repository"
      >
        {{ repository.fullName }}
      </a>
      <span>›</span>
      <span>{{ planNumber }}</span>
    </nav>

    <h1>Implementation Plan: {{ planTitle }}</h1>

    <div class="plan-header__badges">
      <PlanBadge kind="type" :value="plan.type" />
      <PlanBadge kind="priority" :value="plan.priority" />
      <PlanBadge v-for="scope in scopeValues" :key="scope" kind="scope" :value="scope" />
    </div>

    <p class="plan-header__copy-status" aria-live="polite">
      {{
        copyState === 'copied'
          ? 'Link copied.'
          : copyState === 'failed'
            ? 'Unable to copy link.'
            : ''
      }}
    </p>
  </BaseCard>
</template>

<style scoped>
.plan-header__top-row,
.plan-header__actions,
.plan-header__breadcrumb,
.plan-header__badges {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.plan-header__top-row {
  justify-content: space-between;
  flex-wrap: wrap;
}

.plan-header__breadcrumb,
.plan-header__copy-status {
  color: var(--color-text-secondary);
}

.plan-header__badges {
  flex-wrap: wrap;
}

.plan-header__copy-status {
  min-height: var(--line-height-body-small);
  font-size: var(--text-body-small);
}
</style>
