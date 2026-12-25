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

### `common/LoadingSkeleton.vue`
- **Props:** none
- **Emits:** none
- **Usage:** Placeholder while a page loads. `index.html` contains the same markup, the styles are in `src/assets/styles/loading.css`
  ```vue
  <LoadingSkeleton v-if="status.isLoading" />
  ```

### `common/ReloadButton.vue`
- **Props:**
  - `target?: string`, address to load (default: the current one)
  - `label?: string` (default: `'Reload page'`)
- **Emits:** none
- **Usage:** Loads a page from the server. Without a connection it says so instead
  ```vue
  <ReloadButton label="Try again" :target="error.target" />
  ```

### `common/DataNotices.vue`
- **Props:**
  - `repositories: Repository[]`, repositories of the shown list
- **Emits:** none
- **Usage:** Names failed repositories, missing plans and invalid data. Empty if there is nothing to say
  ```vue
  <DataNotices :repositories="repositories" />
  ```

### `common/ErrorBoundary.vue`
- **Props:**
  - `title?: string`
  - `description?: string`
  - `resetLabel?: string`
  - `error?: unknown | null`
  - `titleTag?: 'h1' | 'h2'` (default: `'h2'`)
  - `resetKey?: string`, shows the content again when it changes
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
  - `highlight?: string`, search text to mark
- **Emits:** none
- **Usage:**
  ```vue
  <PlanBadge kind="priority" :value="plan.priority" />
  ```

### `plan/PlanCard.vue`
- **Props:**
  - `plan: PlanMetadata`
  - `to?: RouteLocationRaw | null` (default: `null`), makes the whole card a link
  - `compact?: boolean` (default: `false`)
  - `highlight?: string`, search text to mark in the card
- **Emits:** none
- **Usage:**
  ```vue
  <PlanCard :plan="plan" :to="getPlanLink(plan)" :highlight="searchQuery" />
  ```

### `plan/PlanGrid.vue`
- **Props:**
  - `plans: PlanMetadata[]`
  - `getPlanLink?: (plan: PlanMetadata) => RouteLocationRaw | null`
  - `compact?: boolean` (default: `false`)
  - `highlight?: string`, search text to mark in the cards
  - `emptyTitle?: string`
  - `emptyMessage?: string`
  - `showClearFilters?: boolean` (default: `false`)
- **Emits:**
  - `clear-filters()`
- **Usage:**
  ```vue
  <PlanGrid :plans="filteredPlans" :get-plan-link="getPlanLink" :show-clear-filters="hasActiveFilters" @clear-filters="clearFilters" />
  ```

### `plan/PlanFilters.vue`
- **Props:** none
- **Emits:** none
- **Usage:** Reads and changes the filters in the address, see `usePlanList`
  ```vue
  <PlanFilters />
  ```

### `plan/PlanSort.vue`
- **Props:** none
- **Emits:** none
- **Usage:** Reads and changes the order in the address, see `usePlanList`
  ```vue
  <PlanSort />
  ```

### `plan/PlanSearch.vue`
- **Props:** none
- **Emits:** none
- **Usage:** Changes the search in the address, next to a list while typing, on other pages with Enter, see `useSearch`
  ```vue
  <PlanSearch />
  ```

### `plan/HighlightedText.vue`
- **Props:**
  - `text: string`
  - `query: string`, marks every occurrence regardless of upper and lower case
- **Emits:** none
- **Usage:**
  ```vue
  <HighlightedText :text="plan.title" :query="searchQuery" />
  ```

### `plan/EmptyState.vue`
- **Props:**
  - `filtered?: boolean` (default: `false`)
  - `title?: string`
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
  - `selected: Repository | null`, `null` stands for all repositories
  - `isLoading?: boolean`, while the repositories are not known yet
- **Emits:**
  - `select(repository: Repository | null)`
- **Usage:**
  ```vue
  <RepositorySelector
    :repositories="repositories"
    :selected="repository"
    @select="selectRepository"
  />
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
  - `repository: Repository`
  - `plans: PlanMetadata[]`
  - `currentIndex: number`, `-1` if the shown plan is not part of the list
- **Emits:** none
- **Usage:**
  ```vue
  <PlanNavigation :repository="repository" :plans="plans" :current-index="currentIndex" />
  ```

### `detail/PlanIssues.vue`
- **Props:**
  - `issues: string[]`
- **Emits:** none
- **Usage:** What the parser could not read
  ```vue
  <PlanIssues v-if="plan.validationIssues.length > 0" :issues="plan.validationIssues" />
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

### `detail/ChecklistState.vue`
- **Props:**
  - `completed: boolean | null`, `null` if the status is unknown
- **Emits:** none
- **Usage:** Symbol of a step or criterion, with the status as text for screen readers
  ```vue
  <ChecklistState :completed="step.completed" />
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
  - `padding?: 'none' | 'compact' | 'default'` (default: `'default'`)
- **Usage:**
  ```vue
  <BaseCard as="article" padding="compact">…</BaseCard>
  ```

### `ui/BaseDisclosure.vue`
- **Props:**
  - `open?: boolean` (default: `false`), works with `v-model:open`
- **Emits:**
  - `update:open(value: boolean)`
- **Slots:** `summary` always visible, `default` visible while open and on paper
- **Usage:**
  ```vue
  <BaseDisclosure>
    <template #summary><h2>Notes</h2></template>
    …
  </BaseDisclosure>
  ```

### `ui/BaseIcon.vue`
- **Props:**
  - `name: 'chevron' | 'close' | 'monitor' | 'moon' | 'search' | 'sun' | 'warning'`
- **Usage:** Decoration only, so the control around it needs a name
  ```vue
  <BaseButton icon aria-label="Clear search"><BaseIcon name="close" /></BaseButton>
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

### `ui/BaseSelect.vue`
- **Props:**
  - `modelValue: T`, other attributes go to the `<select>`
  - `options: readonly { value: T; label: string }[]`, `T` is a string type
- **Emits:**
  - `update:modelValue(value: T)`
- **Usage:**
  ```vue
  <BaseSelect id="sort" v-model="sort" :options="options" />
  ```
