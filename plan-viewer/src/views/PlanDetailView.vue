<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import { isMarkdownFailing, useKeyboard, usePlanList } from '../composables'
import ErrorBoundary from '../components/common/ErrorBoundary.vue'
import ReloadButton from '../components/common/ReloadButton.vue'
import {
  AIIntentCard,
  MetadataFooter,
  NotesSection,
  ObjectiveBlock,
  PlanHeader,
  PlanIssues,
  PlanNavigation,
  PhaseTimeline,
  RolloutPanel,
  ScopeImpactMap,
  SuccessCriteria,
  TestingPanel,
} from '../components/detail'
import { BaseButton, BaseCard } from '../components/ui'
import { usePlansStore, useRepositoriesStore } from '../stores'
import type { PlanMetadata } from '../types'
import { getPlanLocation } from '../utils'

const route = useRoute()
const router = useRouter()
const repositoriesStore = useRepositoriesStore()
const plansStore = usePlansStore()
const { location: listLocation } = usePlanList()

const repository = computed(() =>
  repositoriesStore.resolve(`${route.params.owner}/${route.params.repo}`)
)
const repositoryPlans = computed<PlanMetadata[]>(() =>
  repository.value ? plansStore.plansByRepository(repository.value.fullName) : []
)
const plan = computed(() =>
  repository.value
    ? plansStore.resolve(repository.value.fullName, String(route.params.planId))
    : null
)
const currentPlanIndex = computed(() =>
  plan.value ? repositoryPlans.value.indexOf(plan.value) : -1
)

const navigateToIndex = (index: number): void => {
  const targetPlan = currentPlanIndex.value < 0 ? undefined : repositoryPlans.value[index]
  const location =
    repository.value && targetPlan
      ? getPlanLocation(repository.value, repositoryPlans.value, targetPlan)
      : null

  if (location) {
    void router.push(location)
  }
}

const goBackToIndex = (): void => {
  void router.push(listLocation.value)
}

/** Shows the change an area of the scope map belongs to and continues there with the keyboard. */
const openChange = (index: number): void => {
  const card = document.getElementById(`plan-change-${index + 1}`)
  const details = card?.querySelector('details')

  if (card && details) {
    details.open = true
    card.scrollIntoView({ block: 'nearest' })
    details.querySelector('summary')?.focus()
  }
}

useKeyboard({
  enabled: computed(() => Boolean(repository.value && plan.value)),
  onPreviousPlan: () => navigateToIndex(currentPlanIndex.value - 1),
  onNextPlan: () => navigateToIndex(currentPlanIndex.value + 1),
  onBackToIndex: goBackToIndex,
})

// The template calls the notes optional, so unlike other sections they leave no gap.
const hasNotes = computed(() => Boolean(plan.value?.notes?.trim()))

const sections = computed(() => [
  ...(plan.value?.freeTextWithheld ? [] : [{ id: 'plan-objective', label: 'Objective' }]),
  { id: 'plan-intent', label: 'AI Intent' },
  { id: 'plan-timeline', label: 'Timeline' },
  { id: 'plan-testing', label: 'Testing' },
  { id: 'plan-success', label: 'Success' },
  ...(hasNotes.value ? [{ id: 'plan-notes', label: 'Notes' }] : []),
])

const generatedAt = computed(() =>
  repository.value ? plansStore.generatedAtByRepository[repository.value.fullName] : undefined
)
</script>

<template>
  <section class="plan-detail-view" data-testid="plan-detail-view">
    <BaseCard
      v-if="!plan && repository?.loadStatus === 'failed'"
      as="article"
      data-testid="plan-detail-unavailable"
    >
      <h1>Plan not available</h1>
      <p class="plan-detail-view__not-found-copy">
        The plans of {{ repository.fullName }} could not be loaded when this site was last updated.
        Try again after the next successful update.
      </p>
      <ReloadButton />
      <RouterLink :to="{ name: 'home' }">← Back to plans</RouterLink>
    </BaseCard>

    <BaseCard v-else-if="!plan || !repository" as="article" data-testid="plan-detail-not-found">
      <h1>Plan not found</h1>
      <p class="plan-detail-view__not-found-copy">
        The requested repository or plan could not be resolved from the loaded manifests.
      </p>
      <RouterLink :to="{ name: 'home' }">← Back to plans</RouterLink>
    </BaseCard>

    <ErrorBoundary
      v-else
      title="Unable to render plan details"
      title-tag="h1"
      description="One or more detail sections failed while rendering this plan."
      reset-label="Retry details"
      :reset-key="route.path"
    >
      <PlanHeader :plan="plan" :repository="repository" />

      <BaseCard
        v-if="isMarkdownFailing"
        as="div"
        padding="compact"
        role="status"
        data-testid="plan-detail-unformatted"
      >
        <p>Some texts could not be formatted and appear as they were written.</p>
        <ReloadButton />
      </BaseCard>
      <PlanIssues v-if="plan.validationIssues.length > 0" :issues="plan.validationIssues" />

      <BaseCard
        as="nav"
        padding="compact"
        class="plan-detail-view__section-nav"
        aria-label="Plan sections"
      >
        <!-- Router links count as the current page, no matter which section they lead to. -->
        <BaseButton
          v-for="{ id, label } in sections"
          :key="id"
          :to="{ hash: `#${id}`, query: route.query }"
          aria-current="false"
          >{{ label }}</BaseButton
        >
      </BaseCard>

      <BaseCard
        v-if="plan.freeTextWithheld"
        as="p"
        padding="compact"
        class="plan-detail-view__hint"
        data-testid="plan-detail-free-text-withheld"
      >
        Objective, current state and notes are not published here.
      </BaseCard>
      <section v-else id="plan-objective">
        <ObjectiveBlock :objective="plan.objective" :current-state="plan.currentState" />
      </section>

      <section id="plan-intent" class="plan-detail-view__split-grid">
        <BaseCard as="article" data-testid="plan-detail-intent-cards">
          <h2>AI Intent Cards</h2>
          <p v-if="plan.proposedChanges.length === 0" class="plan-detail-view__empty">
            No proposed changes available.
          </p>
          <AIIntentCard
            v-for="(change, index) in plan.proposedChanges"
            :id="`plan-change-${index + 1}`"
            :key="`${change.heading}-${index}`"
            class="plan-detail-view__change"
            :change="change"
            :index="index"
          />
        </BaseCard>
        <ScopeImpactMap
          :scope-areas="plan.scopeAreas"
          :changes="plan.proposedChanges"
          @select-change="openChange"
        />
      </section>

      <section id="plan-timeline">
        <PhaseTimeline
          :phases="plan.implementationSteps"
          :is-progress-unknown="plan.completionPercentage === null"
        />
      </section>

      <section id="plan-testing" class="plan-detail-view__split-grid">
        <TestingPanel :strategy="plan.testingStrategy" />
        <RolloutPanel :plan="plan.rollout" />
      </section>

      <section id="plan-success">
        <SuccessCriteria
          :criteria="plan.successCriteria"
          :is-progress-unknown="plan.completionPercentage === null"
        />
      </section>

      <section v-if="hasNotes" id="plan-notes">
        <NotesSection :notes="plan.notes" />
      </section>

      <MetadataFooter :plan="plan" :repository="repository" :generated-at="generatedAt" />
      <PlanNavigation
        :repository="repository"
        :plans="repositoryPlans"
        :current-index="currentPlanIndex"
      />
    </ErrorBoundary>
  </section>
</template>

<style scoped>
.plan-detail-view {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-6);
}

.plan-detail-view__section-nav {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.plan-detail-view__split-grid {
  display: grid;
  gap: var(--space-4);
  grid-template-columns: minmax(0, 1fr);
}

.plan-detail-view__hint,
.plan-detail-view__not-found-copy,
.plan-detail-view__empty {
  color: var(--color-text-secondary);
}

/* Marks the card that the scope map has opened, also after a mouse click. */
.plan-detail-view__change:focus-within {
  border-color: var(--color-primary);
}

@media (min-width: 1280px) {
  .plan-detail-view__split-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
}

@media print {
  .plan-detail-view__section-nav,
  :deep(.plan-navigation),
  :deep(.plan-header__top-row) {
    display: none !important;
  }

  /* Same reason as in `BaseCard`. */
  .plan-detail-view,
  .plan-detail-view__split-grid {
    display: block;
  }

  .plan-detail-view__split-grid > :deep(* + *) {
    margin-top: var(--space-4);
  }
}
</style>
