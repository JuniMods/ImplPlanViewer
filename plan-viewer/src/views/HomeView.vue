<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed } from 'vue'

import ErrorBoundary from '../components/common/ErrorBoundary.vue'
import LoadingSpinner from '../components/common/LoadingSpinner.vue'
import { PlanFilters, PlanGrid, PlanSort } from '../components/plan'
import { RepositoryCard } from '../components/repository'
import { usePlanList } from '../composables'
import { usePlansStore, useRepositoriesStore } from '../stores'
import type { PlanMetadata } from '../types'
import { getPlanLocation } from '../utils'
import { selectPlans } from '../utils/planSelection'

const repositoriesStore = useRepositoriesStore()
const plansStore = usePlansStore()
const { all: allRepositories, error: repositoriesError } = storeToRefs(repositoriesStore)
const { loading: plansLoading, error: plansError } = storeToRefs(plansStore)
const { repository, repositories, plans, options, activeFilterCount, clearFilters } = usePlanList()

const visiblePlans = computed(() => selectPlans(plans.value, options.value))
const hasActiveFilters = computed(() => activeFilterCount.value > 0)

const isLoading = computed(() => repositoriesStore.loading || plansLoading.value)

const missingPlansError = computed(() => {
  const missing = repositories.value.filter(({ fullName }) => !plansStore.byRepository[fullName])
  return missing.length > 0
    ? `No plans loaded for ${missing.map(({ fullName }) => fullName).join(', ')}.`
    : null
})

const combinedError = computed(() =>
  [repositoriesError.value, plansError.value, missingPlansError.value]
    .filter((entry): entry is string => Boolean(entry))
    .join(' ')
)

// Otherwise the grid explains itself why it is empty.
const emptyMessage = computed(() =>
  repository.value || hasActiveFilters.value ? '' : 'No plans found in any repository yet.'
)

const planCountLabel = computed(() => {
  const total = plans.value.length
  const label = `${total} ${total === 1 ? 'plan' : 'plans'}`
  return hasActiveFilters.value ? `${visiblePlans.value.length} of ${label}` : label
})

// Does not depend on the list, so a click on a filter does not create all links again.
const planLinks = computed(
  () =>
    new Map(
      allRepositories.value.flatMap((entry) => {
        const entryPlans = plansStore.plansByRepository(entry.fullName)
        return entryPlans.map((plan) => [plan, getPlanLocation(entry, entryPlans, plan)] as const)
      })
    )
)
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
      <RepositoryCard v-if="repository" :repository="repository" compact />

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
            <PlanSort class="home-view__sort" />
          </header>
          <PlanGrid
            :plans="visiblePlans"
            :get-plan-link="getPlanLink"
            :highlight="options.searchQuery"
            :empty-message="emptyMessage"
            :show-clear-filters="hasActiveFilters"
            @clear-filters="clearFilters"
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
  align-items: center;
  gap: var(--space-3);
}

.home-view__sort {
  margin-left: auto;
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
