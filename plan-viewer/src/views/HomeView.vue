<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'

import ErrorBoundary from '../components/common/ErrorBoundary.vue'
import LoadingSpinner from '../components/common/LoadingSpinner.vue'
import { PlanFilters, PlanGrid } from '../components/plan'
import { RepositoryCard } from '../components/repository'
import { useFiltersStore, usePlansStore, useRepositoriesStore } from '../stores'
import type { PlanMetadata } from '../types'
import { getPlanLocation } from '../utils'

const route = useRoute()
const repositoriesStore = useRepositoriesStore()
const plansStore = usePlansStore()
const filtersStore = useFiltersStore()

const { current: currentRepository, error: repositoriesError } = storeToRefs(repositoriesStore)
const { currentPlans, loading: plansLoading, error: plansError } = storeToRefs(plansStore)
const { hasActiveFilters, searchQuery } = storeToRefs(filtersStore)

const selectRepository = (value: string): void => {
  const repository = repositoriesStore.resolve(value)

  if (repository) {
    repositoriesStore.selectRepository(repository.id)
    plansStore.selectRepository(repository.fullName)
  }
}

const extractSearchableText = (plan: PlanMetadata): string[] => [
  plan.type,
  plan.priority,
  plan.scope,
  plan.title,
  plan.objective,
]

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
  [repositoriesError.value, plansError.value]
    .filter((entry): entry is string => Boolean(entry))
    .join(' ')
)

// Otherwise the grid explains itself why it is empty.
const emptyMessage = computed(() =>
  currentRepository.value === null ? 'Select a repository to view implementation plans.' : ''
)

const planCountLabel = computed(() => {
  const total = currentPlans.value.length
  const label = `${total} ${total === 1 ? 'plan' : 'plans'}`
  return hasActiveFilters.value ? `${filteredPlans.value.length} of ${label}` : label
})

watch(
  currentRepository,
  (repository) => {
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
    <header>
      <h1>Plans Overview</h1>
      <p class="home-view__subtitle">
        Browse implementation plans by repository, filters, and search.
      </p>
    </header>

    <ErrorBoundary
      title="Unable to render plans"
      description="A section of the plans overview failed to render."
      reset-label="Reload section"
    >
      <RepositoryCard :repository="currentRepository" compact />

      <p v-if="combinedError" class="home-view__error" data-testid="home-view-error">
        {{ combinedError }}
      </p>
      <LoadingSpinner v-if="isLoading" label="Loading plans…" data-testid="home-view-loading" />

      <div class="home-view__content">
        <aside class="home-view__filters" aria-label="Filters">
          <PlanFilters />
        </aside>
        <section class="home-view__results" aria-labelledby="home-view-results-title">
          <header class="home-view__results-header">
            <h2 id="home-view-results-title">Plans</h2>
            <p class="home-view__count" role="status" data-testid="plan-count">
              {{ planCountLabel }}
            </p>
          </header>
          <PlanGrid
            :plans="filteredPlans"
            :get-plan-link="getPlanLink"
            :highlight="searchQuery"
            :empty-message="emptyMessage"
            :show-clear-filters="hasActiveFilters"
            @clear-filters="filtersStore.clearFilters()"
          />
        </section>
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

.home-view__subtitle {
  margin-top: var(--space-1);
  color: var(--color-text-secondary);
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

.home-view__results {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-3);
}

.home-view__results-header {
  display: flex;
  align-items: baseline;
  gap: var(--space-3);
}

.home-view__count {
  color: var(--color-text-secondary);
}

@media print {
  .home-view__filters {
    display: none;
  }

  .home-view__content {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
