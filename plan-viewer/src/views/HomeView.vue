<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import ErrorBoundary from '../components/common/ErrorBoundary.vue'
import LoadingSpinner from '../components/common/LoadingSpinner.vue'
import { PlanFilters, PlanGrid, PlanSearch } from '../components/plan'
import { RepositoryCard, RepositorySelector, RepositoryStats } from '../components/repository'
import { BaseCard } from '../components/ui'
import { useFiltersStore, usePlansStore, useRepositoriesStore } from '../stores'
import type { PlanMetadata } from '../types'
import { getPlanLocation, getRepositoryNotFoundMessage } from '../utils'

const route = useRoute()
const repositoriesStore = useRepositoriesStore()
const plansStore = usePlansStore()
const filtersStore = useFiltersStore()

const {
  sortedByPlanCount,
  current: currentRepository,
  error: repositoriesError,
} = storeToRefs(repositoriesStore)
const { currentPlans, loading: plansLoading, error: plansError } = storeToRefs(plansStore)
const { hasActiveFilters, searchQuery } = storeToRefs(filtersStore)

const selectedRepository = ref(currentRepository.value?.fullName ?? '')
const selectionError = ref<string | null>(null)

const normalizeString = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''

const selectRepository = (value: string): void => {
  const repository = repositoriesStore.resolve(value)

  if (!repository) {
    selectionError.value = value.trim().length > 0 ? getRepositoryNotFoundMessage(value) : null
    return
  }

  selectionError.value = null
  selectedRepository.value = repository.fullName
  repositoriesStore.selectRepository(repository.id)
  plansStore.selectRepository(repository.fullName)
}

const extractSearchableText = (plan: PlanMetadata): string[] => {
  const record = plan as unknown as Record<string, unknown>
  return [
    plan.type,
    plan.priority,
    plan.scope,
    normalizeString(record.title),
    normalizeString(record.objective),
    normalizeString(record.summary),
    normalizeString(record.description),
    normalizeString(record.repositoryName),
  ].filter((value) => value.length > 0)
}

const normalizedSearchQuery = computed(() => searchQuery.value.trim().toLowerCase())

const filteredPlans = computed(() =>
  currentPlans.value.filter((plan) => {
    if (!filtersStore.filterFunction(plan)) {
      return false
    }

    if (!normalizedSearchQuery.value) {
      return true
    }

    const searchableContent = extractSearchableText(plan).join(' ').toLowerCase()
    return searchableContent.includes(normalizedSearchQuery.value)
  })
)

const isLoading = computed(() => repositoriesStore.loading || plansLoading.value)

const combinedError = computed(() =>
  [selectionError.value, repositoriesError.value, plansError.value]
    .filter((entry): entry is string => Boolean(entry))
    .join(' ')
)

const emptyMessage = computed(() =>
  currentRepository.value === null
    ? 'Select a repository to view implementation plans.'
    : 'No plans match the current repository and filters.'
)

watch(
  currentRepository,
  (repository) => {
    selectionError.value = null
    selectedRepository.value = repository?.fullName ?? ''
    if (repository && plansStore.currentRepository !== repository.fullName) {
      plansStore.selectRepository(repository.fullName)
    }
  },
  { immediate: true }
)

watch(
  () =>
    route.params.owner && route.params.repo ? `${route.params.owner}/${route.params.repo}` : null,
  (fullName) => {
    if (fullName) {
      selectRepository(fullName)
    }
  },
  { immediate: true }
)

const planLinks = computed(() => {
  const repository = currentRepository.value
  const plans = currentPlans.value
  return new Map(
    repository ? plans.map((plan) => [plan, getPlanLocation(repository, plans, plan)]) : []
  )
})
const getPlanLink = (plan: PlanMetadata) => planLinks.value.get(plan) ?? null
</script>

<template>
  <section id="plans" class="home-view" data-testid="home-view">
    <BaseCard as="header" class="home-view__header">
      <div>
        <h1>Plans Overview</h1>
        <p class="home-view__subtitle">
          Browse implementation plans by repository, filters, and search.
        </p>
      </div>
      <div class="home-view__header-controls">
        <RepositorySelector
          v-model="selectedRepository"
          :repositories="sortedByPlanCount"
          :disabled="isLoading"
          @select="selectRepository"
        />
        <RepositoryStats :repository="currentRepository" />
      </div>
    </BaseCard>

    <ErrorBoundary
      title="Unable to render plans"
      description="A section of the plans overview failed to render."
      reset-label="Reload section"
    >
      <RepositoryCard :repository="currentRepository" compact />
      <PlanSearch />

      <p v-if="combinedError" class="home-view__error" data-testid="home-view-error">
        {{ combinedError }}
      </p>
      <LoadingSpinner v-if="isLoading" label="Loading plans…" data-testid="home-view-loading" />

      <div class="home-view__content">
        <aside>
          <PlanFilters />
        </aside>
        <div>
          <PlanGrid
            :plans="filteredPlans"
            :get-plan-link="getPlanLink"
            :empty-message="emptyMessage"
            :show-clear-filters="hasActiveFilters"
            @clear-filters="filtersStore.clearFilters()"
          />
        </div>
      </div>
    </ErrorBoundary>
  </section>
</template>

<style scoped>
.home-view {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-6);
}

.home-view__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}

.home-view__subtitle {
  margin-top: var(--space-1);
  color: var(--color-text-secondary);
}

.home-view__header-controls {
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  align-items: center;
}

.home-view__error {
  border-radius: var(--radius-default);
  padding: var(--space-3);
  background: var(--color-error-tint);
  color: var(--color-on-error-tint);
}

.home-view__content {
  display: grid;
  gap: var(--space-4);
  grid-template-columns: 256px minmax(0, 1fr);
  align-items: start;
}
</style>
