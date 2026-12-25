# Component Library

This document lists every Vue component in `plan-viewer/src/components`, including its public props, emitted events, and a minimal usage example.

## Common Components

### `common/AppHeader.vue`
- **Props:** none
- **Emits:** none
- **Usage:**
  ```vue
  <AppHeader />
  ```

### `common/AppFooter.vue`
- **Props:** none
- **Emits:** none
- **Usage:**
  ```vue
  <AppFooter />
  ```

### `common/ThemeToggle.vue`
- **Props:** none
- **Emits:** none
- **Usage:**
  ```vue
  <ThemeToggle />
  ```

### `common/LoadingSpinner.vue`
- **Props:**
  - `variant?: 'spinner' | 'skeleton'` (default: `'spinner'`)
  - `label?: string` (default: `'Loading…'`)
  - `showLabel?: boolean` (default: `true`)
  - `skeletonLines?: number` (default: `3`)
- **Emits:** none
- **Usage:**
  ```vue
  <LoadingSpinner variant="skeleton" :skeleton-lines="4" label="Loading plans" />
  ```

### `common/ErrorBoundary.vue`
- **Props:**
  - `title?: string`
  - `description?: string`
  - `resetLabel?: string`
  - `error?: unknown | null`
- **Emits:**
  - `error(error: unknown)`
  - `reset()`
- **Usage:**
  ```vue
  <ErrorBoundary @reset="reload" @error="onRenderError">
    <PlanGrid :plans="plans" />
  </ErrorBoundary>
  ```

## Plan Components

### `plan/PlanBadge.vue`
- **Props:**
  - `kind: 'type' | 'priority' | 'scope'`
  - `value?: string | null`
- **Emits:** none
- **Usage:**
  ```vue
  <PlanBadge kind="priority" :value="plan.priority" />
  ```

### `plan/PlanCard.vue`
- **Props:**
  - `plan: PlanMetadata`
  - `compact?: boolean` (default: `false`)
- **Emits:**
  - `click()`
- **Usage:**
  ```vue
  <PlanCard :plan="plan" @click="openPlan(plan)" />
  ```

### `plan/PlanGrid.vue`
- **Props:**
  - `plans: PlanMetadata[]`
  - `compact?: boolean` (default: `false`)
  - `emptyMessage?: string`
  - `showClearFilters?: boolean` (default: `false`)
- **Emits:**
  - `select(plan: PlanMetadata)`
  - `clear-filters()`
- **Usage:**
  ```vue
  <PlanGrid :plans="filteredPlans" :show-clear-filters="hasActiveFilters" @select="openPlan" @clear-filters="clearFilters" />
  ```

### `plan/PlanFilters.vue`
- **Props:** none
- **Emits:**
  - `update:filters(filters: FilterState)`
- **Usage:**
  ```vue
  <PlanFilters @update:filters="onFiltersChanged" />
  ```

### `plan/PlanSearch.vue`
- **Props:** none
- **Emits:**
  - `update:query(query: string)`
- **Usage:**
  ```vue
  <PlanSearch @update:query="onQueryChanged" />
  ```

### `plan/EmptyState.vue`
- **Props:**
  - `filtered?: boolean` (default: `false`)
  - `message?: string`
  - `clearLabel?: string` (default: `'Clear filters'`)
- **Emits:**
  - `clear()`
- **Usage:**
  ```vue
  <EmptyState filtered message="No plans match" @clear="clearFilters" />
  ```

## Repository Components

### `repository/RepositorySelector.vue`
- **Props:**
  - `repositories: Repository[]`
  - `modelValue: string`
  - `disabled?: boolean` (default: `false`)
- **Emits:**
  - `update:modelValue(value: string)`
  - `select(value: string)`
- **Usage:**
  ```vue
  <RepositorySelector
    v-model="selectedRepository"
    :repositories="repositories"
    @select="selectRepository"
  />
  ```

### `repository/RepositoryStats.vue`
- **Props:**
  - `repository: Repository | null`
- **Emits:** none
- **Usage:**
  ```vue
  <RepositoryStats :repository="currentRepository" />
  ```

### `repository/RepositoryCard.vue`
- **Props:**
  - `repository: Repository | null`
  - `compact?: boolean` (default: `false`)
- **Emits:** none
- **Usage:**
  ```vue
  <RepositoryCard :repository="currentRepository" />
  ```

## Detail Components

### `detail/PlanHeader.vue`
- **Props:**
  - `plan: PlanMetadata`
  - `repository: Repository`
- **Emits:** none
- **Usage:**
  ```vue
  <PlanHeader :plan="plan" :repository="repository" />
  ```

### `detail/ObjectiveBlock.vue`
- **Props:**
  - `objective: string`
  - `currentState?: string`
- **Emits:** none
- **Usage:**
  ```vue
  <ObjectiveBlock :objective="plan.objective" :current-state="plan.currentState" />
  ```

### `detail/AIIntentCard.vue`
- **Props:**
  - `change: ProposedChange`
  - `index: number`
- **Emits:** none
- **Usage:**
  ```vue
  <AIIntentCard v-for="(change, index) in plan.proposedChanges" :key="index" :change="change" :index="index" />
  ```

### `detail/ScopeImpactMap.vue`
- **Props:**
  - `scopeAreas?: ScopeArea[]` (default: `[]`)
  - `changes?: ProposedChange[]` (default: `[]`), makes the areas selectable that belong to one of them
- **Emits:**
  - `select-change(index: number)`, position of the change in `changes`
- **Usage:** Why this is no graph: [DESIGN.md](../DESIGN.md#scope-map)
  ```vue
  <ScopeImpactMap :scope-areas="plan.scopeAreas" :changes="plan.proposedChanges" @select-change="openChange" />
  ```

### `detail/PhaseTimeline.vue`
- **Props:**
  - `phases?: Phase[]` (default: `[]`)
  - `isProgressUnknown?: boolean` (default: `false`, shows no share of completed steps)
- **Emits:** none
- **Usage:**
  ```vue
  <PhaseTimeline :phases="plan.implementationSteps" />
  ```

### `detail/TestingPanel.vue`
- **Props:**
  - `strategy?: string`
- **Emits:** none
- **Usage:**
  ```vue
  <TestingPanel :strategy="plan.testingStrategy" />
  ```

### `detail/RolloutPanel.vue`
- **Props:**
  - `plan?: string`
- **Emits:** none
- **Usage:**
  ```vue
  <RolloutPanel :plan="plan.rollout" />
  ```

### `detail/SuccessCriteria.vue`
- **Props:**
  - `criteria?: ChecklistItem[]` (default: `[]`)
  - `isProgressUnknown?: boolean` (default: `false`, shows no share of completed criteria)
- **Emits:** none
- **Usage:**
  ```vue
  <SuccessCriteria :criteria="plan.successCriteria" />
  ```

### `detail/NotesSection.vue`
- **Props:**
  - `notes?: string`
- **Emits:** none
- **Usage:**
  ```vue
  <NotesSection :notes="plan.notes" />
  ```

### `detail/PlanNavigation.vue`
- **Props:**
  - `plans: PlanMetadata[]`
  - `currentPlanId: string | number`
  - `basePath?: string`
- **Emits:** none
- **Usage:**
  ```vue
  <PlanNavigation :plans="plans" :current-plan-id="plan.id" base-path="/plan" />
  ```

### `detail/MetadataFooter.vue`
- **Props:**
  - `plan: PlanMetadata`
  - `repository: Repository`
  - `generatedAt?: string`
- **Emits:** none
- **Usage:**
  ```vue
  <MetadataFooter :plan="plan" :repository="repository" :generated-at="manifestGeneratedAt" />
  ```

### `detail/InlineMarkdown.vue`
- **Props:**
  - `content: string`
- **Emits:** none
- **Usage:** Markdown of a step or criterion. A single line stays inline, nested points become a list
  ```vue
  <InlineMarkdown :content="step.text" />
  ```

## Base Components

Every button, card and text field uses these components. Colors and sizes come from `src/assets/styles/design-tokens.css`, see [DESIGN.md](../DESIGN.md).

### `ui/BaseButton.vue`
- **Props:**
  - `to?: RouteLocationRaw` renders a router link
  - `href?: string` renders a plain link
  - `disabled?: boolean` (default: `false`)
  - `icon?: boolean` (default: `false`), square button that needs an `aria-label`
- **Usage:**
  ```vue
  <BaseButton @click="copyLink">Copy Link</BaseButton>
  <BaseButton :to="{ name: 'home' }">Home</BaseButton>
  ```

### `ui/BaseCard.vue`
- **Props:**
  - `as?: string` (default: `'section'`), the HTML element
  - `padding?: 'compact' | 'default'` (default: `'default'`)
- **Usage:**
  ```vue
  <BaseCard as="article" padding="compact">…</BaseCard>
  ```

### `ui/BaseInput.vue`
- **Props:**
  - `modelValue: string`, other attributes go to the `<input>`
- **Emits:**
  - `update:modelValue(value: string)`
- **Exposes:** `focus()` focuses the field and selects its text
- **Usage:**
  ```vue
  <BaseInput id="search" v-model="query" type="search" placeholder="Search plans" />
  ```
