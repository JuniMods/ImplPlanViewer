<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { RouterLink } from 'vue-router'

import { usePlanList } from '../../composables'
import { useAppStatusStore, useRepositoriesStore } from '../../stores'
import PlanSearch from '../plan/PlanSearch.vue'
import RepositorySelector from '../repository/RepositorySelector.vue'
import { BaseButton } from '../ui'
import ThemeToggle from './ThemeToggle.vue'

const GITHUB_REPO_URL = 'https://github.com/JuniMods/ImplPlanViewer'

const status = useAppStatusStore()
const { sortedByPlanCount } = storeToRefs(useRepositoriesStore())
const { repository, location, selectRepository } = usePlanList()
</script>

<template>
  <div class="app-header">
    <!-- The start page always opens a list, so only "Plans" counts as the current page. -->
    <RouterLink :to="{ name: 'home' }" class="app-header__brand" aria-current="false">
      <span class="app-header__logo" aria-hidden="true">IP</span>
      <span class="app-header__title">Implementation Plan Viewer</span>
    </RouterLink>

    <nav class="app-header__nav" aria-label="Primary navigation">
      <BaseButton :to="{ name: 'home' }" aria-current="false">Home</BaseButton>
      <BaseButton :to="location">Plans</BaseButton>
    </nav>

    <RepositorySelector
      class="app-header__repository"
      :repositories="sortedByPlanCount"
      :selected="repository"
      :is-loading="status.isLoading"
      @select="selectRepository"
    />
    <PlanSearch class="app-header__search" />

    <div class="app-header__actions">
      <ThemeToggle />
      <BaseButton
        :href="GITHUB_REPO_URL"
        target="_blank"
        rel="noreferrer noopener"
        aria-label="Open project source on GitHub (opens in a new tab)"
      >
        GitHub
      </BaseButton>
    </div>
  </div>
</template>

<style scoped>
/* One row at every supported width: only the two fields give way. */
.app-header {
  display: flex;
  gap: var(--space-4);
  align-items: center;
  height: var(--header-height);
  padding: 0 var(--space-6);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}

.app-header__brand,
.app-header__nav,
.app-header__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-2);
}

.app-header__brand {
  color: var(--color-text);
  transition: opacity var(--transition-fast);
}

.app-header__brand:hover {
  opacity: 0.8;
}

.app-header__logo {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-default);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: var(--text-caption);
  font-weight: var(--font-weight-bold);
  color: var(--color-on-primary-solid);
  background: var(--color-primary-solid);
}

.app-header__title {
  font-size: var(--text-h4);
  font-weight: var(--font-weight-semibold);
}

.app-header__repository,
.app-header__search {
  flex: 1;
  min-width: 0;
}

@media (max-width: 1024px) {
  .app-header {
    padding: 0 var(--space-4);
  }
}
</style>
