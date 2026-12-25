<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import { usePlanList } from '../../composables'
import type { PlanMetadata, Repository } from '../../types'
import { formatPlanNumber, getPlanSourceUrl } from '../../utils'
import { splitScope } from '../../utils/parsers/scopeAreas'
import PlanBadge from '../plan/PlanBadge.vue'
import { BaseButton, BaseCard } from '../ui'

const props = defineProps<{
  plan: PlanMetadata
  repository: Repository
}>()

const { location: listLocation } = usePlanList()

const scopeValues = computed(() => splitScope(props.plan.scope))

const copyState = ref<'idle' | 'copied' | 'failed'>('idle')

watch(
  () => props.plan,
  () => {
    copyState.value = 'idle'
  }
)

const copyLink = async (): Promise<void> => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || !navigator.clipboard) {
    copyState.value = 'failed'
    return
  }

  const { plan } = props
  const result = await navigator.clipboard.writeText(window.location.href).then(
    () => 'copied' as const,
    () => 'failed' as const
  )

  if (plan === props.plan) {
    copyState.value = result
  }
}
</script>

<template>
  <BaseCard as="header" class="plan-header" data-testid="plan-header">
    <div class="plan-header__top-row">
      <RouterLink :to="listLocation" data-testid="plan-header-back">← Back to Index</RouterLink>

      <div class="plan-header__actions">
        <p class="plan-header__copy-status" role="status">
          {{
            copyState === 'copied'
              ? 'Link copied.'
              : copyState === 'failed'
                ? 'Unable to copy link.'
                : ''
          }}
        </p>
        <BaseButton data-testid="plan-header-copy" @click="copyLink">Copy Link</BaseButton>
        <BaseButton
          :href="getPlanSourceUrl(plan, repository)"
          target="_blank"
          rel="noreferrer noopener"
          data-testid="plan-header-source"
        >
          GitHub file
        </BaseButton>
      </div>
    </div>

    <nav class="plan-header__breadcrumb" aria-label="Plan breadcrumb">
      <a
        :href="repository.htmlUrl"
        target="_blank"
        rel="noreferrer noopener"
        class="plan-header__repository"
        data-testid="plan-header-repository"
      >
        {{ repository.fullName }}
      </a>
      <span aria-hidden="true">›</span>
      <span>{{ formatPlanNumber(plan) }}</span>
    </nav>

    <h1>Implementation Plan: {{ plan.title }}</h1>

    <div class="plan-header__badges">
      <PlanBadge kind="type" :value="plan.type" />
      <PlanBadge kind="priority" :value="plan.priority" />
      <PlanBadge v-for="scope in scopeValues" :key="scope" kind="scope" :value="scope" />
    </div>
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

.plan-header__repository {
  min-width: 0;
}

.plan-header__badges {
  flex-wrap: wrap;
}

.plan-header__copy-status {
  font-size: var(--text-body-small);
}
</style>
