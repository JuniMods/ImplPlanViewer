<script setup lang="ts">
import { computed, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import { useKeyboard } from '../composables'
import ErrorBoundary from '../components/common/ErrorBoundary.vue'
import {
  AIIntentCard,
  MetadataFooter,
  NotesSection,
  ObjectiveBlock,
  PlanHeader,
  PlanNavigation,
  PhaseTimeline,
  RolloutPanel,
  ScopeImpactMap,
  SuccessCriteria,
  TestingPanel,
} from '../components/detail'
import { usePlansStore, useRepositoriesStore } from '../stores'
import type { Criterion, Phase, PlanMetadata, ProposedChange, ScopeArea } from '../types'
import { isCriterion, isPhase, isProposedChange, isScopeArea } from '../types'
import {
  getPlanLocation,
  getRepositoryLocation,
  parseCheckboxes,
  parseProposedChanges,
  parseScopeAreas,
  parseSections,
} from '../utils'

type PlanRecord = PlanMetadata & Record<string, unknown>

const PHASE_HEADING_PATTERN =
  /^\s*(?:(?:\d+\.\s*)?\*\*Phase\s*(\d+)\s*:\s*(.+?)\*\*|###\s*(?:Phase\s*)?(\d+)[.: -]*(.+?)|Phase\s*(\d+)\s*[:-]\s*(.+))\s*$/iu

const route = useRoute()
const router = useRouter()
const repositoriesStore = useRepositoriesStore()
const plansStore = usePlansStore()

const normalizeString = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''

const toPlanRecord = (plan: PlanMetadata): PlanRecord => plan as PlanRecord

const resolveArrayField = <T,>(
  record: PlanRecord,
  keys: string[],
  guard: (value: unknown) => value is T
): T[] | null => {
  for (const key of keys) {
    const value = record[key]

    if (!Array.isArray(value)) {
      continue
    }

    const filtered = value.filter(guard)
    if (filtered.length > 0) {
      return filtered
    }
  }

  return null
}

const parsePhases = (implementationSteps: string): Phase[] => {
  const normalized = implementationSteps.trim()
  if (!normalized) {
    return []
  }

  const lines = normalized.split(/\r?\n/u)
  const phases: Array<{ number: number; name: string; lines: string[] }> = []
  let activePhase: { number: number; name: string; lines: string[] } | null = null
  let inferredPhaseNumber = 1

  const flush = (): void => {
    if (!activePhase) {
      return
    }
    phases.push(activePhase)
    activePhase = null
  }

  for (const line of lines) {
    const match = line.match(PHASE_HEADING_PATTERN)

    if (match) {
      flush()
      const phaseNumber = Number(match[1] ?? match[3] ?? match[5] ?? inferredPhaseNumber)
      const phaseName = normalizeString(match[2] ?? match[4] ?? match[6] ?? `Phase ${phaseNumber}`)

      activePhase = {
        number: Number.isFinite(phaseNumber) && phaseNumber > 0 ? phaseNumber : inferredPhaseNumber,
        name: phaseName || `Phase ${phaseNumber}`,
        lines: [],
      }
      inferredPhaseNumber = activePhase.number + 1
      continue
    }

    if (!activePhase) {
      activePhase = {
        number: inferredPhaseNumber,
        name: 'Implementation',
        lines: [],
      }
    }

    activePhase.lines.push(line)
  }

  flush()

  return phases
    .map((phase) => ({
      number: phase.number,
      name: phase.name,
      steps: parseCheckboxes(phase.lines.join('\n')).items,
    }))
    .filter((phase) => phase.steps.length > 0)
}

const repository = computed(() =>
  repositoriesStore.resolve(`${route.params.owner}/${route.params.repo}`)
)
const repositoryPlans = computed<PlanMetadata[]>(() =>
  repository.value ? plansStore.plansByRepository(repository.value.fullName) : []
)
const plan = computed(() =>
  repository.value
    ? plansStore.resolve(repository.value.fullName, normalizeString(route.params.planId))
    : null
)
const planRecord = computed<PlanRecord | null>(() => (plan.value ? toPlanRecord(plan.value) : null))

const planContent = computed(() => {
  if (!planRecord.value) {
    return ''
  }

  const keys = ['markdown', 'content', 'body', 'rawContent', 'text']
  for (const key of keys) {
    const value = normalizeString(planRecord.value[key])
    if (value) {
      return value
    }
  }

  return ''
})

const parsedSections = computed(() => (planContent.value ? parseSections(planContent.value) : null))

const objective = computed(
  () => normalizeString(planRecord.value?.objective) || parsedSections.value?.objective || ''
)
const currentStateSection = computed(
  () => normalizeString(planRecord.value?.currentState) || parsedSections.value?.currentState || ''
)
const proposedChanges = computed<ProposedChange[]>(() => {
  if (!planRecord.value) {
    return []
  }

  return (
    resolveArrayField(planRecord.value, ['proposedChanges', 'changes'], isProposedChange) ??
    parseProposedChanges(parsedSections.value?.proposedChanges ?? '')
  )
})
const phases = computed<Phase[]>(() => {
  if (!planRecord.value) {
    return []
  }

  return (
    resolveArrayField(planRecord.value, ['phases', 'implementationPhases'], isPhase) ??
    parsePhases(parsedSections.value?.implementationSteps ?? '')
  )
})
const testingStrategy = computed(
  () =>
    normalizeString(planRecord.value?.testingStrategy) ||
    normalizeString(planRecord.value?.testing) ||
    parsedSections.value?.testingStrategy ||
    ''
)
const rolloutPlan = computed(
  () =>
    normalizeString(planRecord.value?.rolloutPlan) ||
    normalizeString(planRecord.value?.rollout) ||
    parsedSections.value?.rollout ||
    ''
)
const successCriteria = computed<Criterion[]>(() => {
  if (!planRecord.value) {
    return []
  }

  return (
    resolveArrayField(planRecord.value, ['successCriteria', 'criteria'], isCriterion) ??
    parseCheckboxes(parsedSections.value?.successCriteria ?? '').items
  )
})
const notes = computed(
  () => normalizeString(planRecord.value?.notes) || parsedSections.value?.notes || ''
)
const scopeAreas = computed<ScopeArea[]>(() => {
  if (!planRecord.value) {
    return []
  }

  return (
    resolveArrayField(planRecord.value, ['scopeAreas', 'affectedAreas'], isScopeArea) ??
    parseScopeAreas(planContent.value)
  )
})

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
  void router.push(repository.value ? getRepositoryLocation(repository.value) : { name: 'home' })
}

useKeyboard({
  enabled: computed(() => Boolean(repository.value && plan.value)),
  onPreviousPlan: () => navigateToIndex(currentPlanIndex.value - 1),
  onNextPlan: () => navigateToIndex(currentPlanIndex.value + 1),
  onBackToIndex: goBackToIndex,
})

// Header and "Plans" link follow the stores, so a deep link has to select its repository there.
watch(
  repository,
  (current) => {
    if (current) {
      repositoriesStore.selectRepository(current.id)
      plansStore.selectRepository(current.fullName)
    }
  },
  { immediate: true }
)

const isNotFound = computed(() => !repository.value || !plan.value)
const generatedAt = computed(() => normalizeString(planRecord.value?.generatedAt))
</script>

<template>
  <section class="plan-detail-view" data-testid="plan-detail-view">
    <article
      v-if="isNotFound"
      class="plan-detail-view__not-found"
      data-testid="plan-detail-not-found"
    >
      <h1 class="plan-detail-view__not-found-title">Plan not found</h1>
      <p class="plan-detail-view__not-found-copy">
        The requested repository or plan could not be resolved from the loaded manifests.
      </p>
      <RouterLink :to="{ name: 'home' }" class="plan-detail-view__not-found-link"
        >← Back to plans</RouterLink
      >
    </article>

    <ErrorBoundary
      v-else-if="plan && repository"
      title="Unable to render plan details"
      description="One or more detail sections failed while rendering this plan."
      reset-label="Retry details"
    >
      <PlanHeader :plan="plan" :repository="repository" />

      <nav class="plan-detail-view__section-nav" aria-label="Plan sections">
        <a href="#plan-objective">Objective</a>
        <a href="#plan-intent">AI Intent</a>
        <a href="#plan-timeline">Timeline</a>
        <a href="#plan-testing">Testing</a>
        <a href="#plan-success">Success</a>
        <a href="#plan-notes">Notes</a>
      </nav>

      <section id="plan-objective">
        <ObjectiveBlock :objective="objective" :current-state="currentStateSection" />
      </section>

      <section id="plan-intent" class="plan-detail-view__split-grid">
        <article class="plan-detail-view__intent-cards" data-testid="plan-detail-intent-cards">
          <h2>AI Intent Cards</h2>
          <p v-if="proposedChanges.length === 0" class="plan-detail-view__empty">
            No proposed changes available.
          </p>
          <AIIntentCard
            v-for="(change, index) in proposedChanges"
            :key="`${change.heading}-${index}`"
            :change="change"
            :index="index"
          />
        </article>
        <ScopeImpactMap
          :scope-areas="scopeAreas"
          :plan-label="normalizeString(planRecord?.title) || 'Implementation Plan'"
        />
      </section>

      <section id="plan-timeline">
        <PhaseTimeline :phases="phases" />
      </section>

      <section id="plan-testing" class="plan-detail-view__split-grid">
        <TestingPanel :strategy="testingStrategy" />
        <RolloutPanel :plan="rolloutPlan" />
      </section>

      <section id="plan-success">
        <SuccessCriteria :criteria="successCriteria" />
      </section>

      <section id="plan-notes">
        <NotesSection :notes="notes" />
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
  padding: 0.25rem;
  display: grid;
  gap: 1.25rem;
}

.plan-detail-view__not-found {
  border: 1px solid color-mix(in srgb, var(--border) 72%, transparent);
  border-radius: 0.5rem;
  padding: 1.1rem;
  text-align: left;
  display: grid;
  gap: 0.55rem;
  background: color-mix(in srgb, var(--surface-2) 90%, transparent);
}

.plan-detail-view__not-found-title {
  margin: 0;
  font-size: 1.3rem;
}

.plan-detail-view__not-found-copy {
  margin: 0;
  color: var(--text-m, var(--text));
}

.plan-detail-view__not-found-link,
.plan-detail-view__section-nav a {
  color: var(--accent);
  text-decoration: none;
}

.plan-detail-view__section-nav {
  border: 1px solid color-mix(in srgb, var(--border) 72%, transparent);
  border-radius: 0.5rem;
  padding: 0.8rem 0.95rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  background: color-mix(in srgb, var(--surface-2) 92%, transparent);
  box-shadow: var(--shadow-sm);
}

.plan-detail-view__section-nav a {
  border: 1px solid color-mix(in srgb, var(--border) 80%, transparent);
  border-radius: 0.3rem;
  padding: 0.3rem 0.62rem;
  font-size: 0.84rem;
  background: color-mix(in srgb, var(--surface-1) 90%, transparent);
}

.plan-detail-view__section-nav a:hover {
  border-color: var(--border-strong);
}

.plan-detail-view__split-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: minmax(0, 1fr);
}

.plan-detail-view__intent-cards {
  display: grid;
  gap: 0.9rem;
  border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
  border-radius: 0.5rem;
  padding: 1rem;
  background: color-mix(in srgb, var(--surface-2) 90%, transparent);
}

.plan-detail-view__intent-cards h2 {
  margin: 0;
  font-size: 1.1rem;
}

.plan-detail-view__empty {
  margin: 0;
  color: var(--text-m, var(--text));
}

@media (min-width: 1080px) {
  .plan-detail-view__split-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
}

@media print {
  .plan-detail-view {
    padding: 0;
  }

  .plan-detail-view__section-nav,
  :deep(.plan-navigation),
  :deep(.plan-header__top-row) {
    display: none !important;
  }
}
</style>
