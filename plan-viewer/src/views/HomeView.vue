<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import DataNotices from '../components/common/DataNotices.vue'
import ErrorBoundary from '../components/common/ErrorBoundary.vue'
import { PlanFilters, PlanGrid, PlanSort } from '../components/plan'
import { RepositoryCard } from '../components/repository'
import { usePlanList } from '../composables'
import { usePlansStore, useRepositoriesStore } from '../stores'
import type { PlanMetadata } from '../types'
import { getPlanLocation } from '../utils'
import { selectPlans } from '../utils/planSelection'

const SETUP_URL = 'https://github.com/JuniMods/ImplPlanViewer#readme'

const route = useRoute()
const plansStore = usePlansStore()
const { all: allRepositories } = storeToRefs(useRepositoriesStore())
const { repository, repositories, plans, options, activeFilterCount, clearFilters } = usePlanList()

const visiblePlans = computed(() => selectPlans(plans.value, options.value))
const hasActiveFilters = computed(() => activeFilterCount.value > 0)

const isSetUp = computed(() => allRepositories.value.length > 0)

/** Why there are no plans, whatever the filters say. */
const emptyState = computed(() => {
  if (!isSetUp.value) {
    return {
      title: 'No repositories yet',
      message: 'Repositories with a folder "implementation-plans" appear here.',
    }
  }
  if (repositories.value.every(({ loadStatus }) => loadStatus === 'failed')) {
    return {
      title: 'Plans not available',
      message: 'The plans could not be loaded when this site was last updated.',
    }
  }
  // Otherwise the grid explains itself why it is empty.
  return {
    title: '',
    message:
      repository.value || plans.value.length > 0 ? '' : 'No plans found in any repository yet.',
  }
})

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
      :reset-key="route.fullPath"
    >
      <RepositoryCard v-if="repository" :repository="repository" compact />

      <DataNotices :repositories="repositories" />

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
            :empty-title="emptyState.title"
            :empty-message="emptyState.message"
            :show-clear-filters="hasActiveFilters && plans.length > 0"
            @clear-filters="clearFilters"
          >
            <template v-if="!isSetUp" #empty>
              <a :href="SETUP_URL" target="_blank" rel="noreferrer noopener">How to add plans</a>
            </template>
          </PlanGrid>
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
