<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import { useSearch } from '../../composables'
import { usePlansStore, useRepositoriesStore } from '../../stores'
import { getRepositoryLocation, getRepositoryNotFoundMessage } from '../../utils'
import { RepositorySelector, RepositoryStats } from '../repository'
import { BaseButton, BaseInput } from '../ui'
import ThemeToggle from './ThemeToggle.vue'

const GITHUB_REPO_URL = 'https://github.com/JuniMods/ImplPlanViewer'

const repositoriesStore = useRepositoriesStore()
const plansStore = usePlansStore()
const { query, flush } = useSearch({ debounceMs: 200 })
const { sortedByPlanCount, current } = storeToRefs(repositoriesStore)
const selectedRepository = ref(current.value?.fullName ?? '')
const selectionError = ref<string | null>(null)
const mobileSearchOpen = ref(false)
const plansLocation = computed(() =>
  current.value ? getRepositoryLocation(current.value) : { name: 'home' }
)

const syncUrlQuery = (): void => {
  if (typeof window === 'undefined') {
    return
  }

  const url = new URL(window.location.href)

  if (current.value?.fullName) {
    url.searchParams.set('repo', current.value.fullName)
  } else {
    url.searchParams.delete('repo')
  }

  const normalizedQuery = query.value.trim()
  if (normalizedQuery) {
    url.searchParams.set('q', normalizedQuery)
  } else {
    url.searchParams.delete('q')
  }

  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
}

const selectRepository = (selection: string): void => {
  if (!selection) {
    repositoriesStore.clearSelection()
    plansStore.clearSelection()
    syncUrlQuery()
    return
  }

  const repository = repositoriesStore.resolve(selection)

  if (!repository) {
    selectionError.value = getRepositoryNotFoundMessage(selection)
    return
  }

  repositoriesStore.selectRepository(repository.id)
  selectedRepository.value = repository.fullName

  const nextRepository = repositoriesStore.current
  if (nextRepository) {
    plansStore.selectRepository(nextRepository.fullName)
  }

  syncUrlQuery()
}

const applyInitialRepositoryFromUrl = (): void => {
  if (typeof window === 'undefined') {
    return
  }

  const repoFromUrl = new URL(window.location.href).searchParams.get('repo')
  if (!repoFromUrl) {
    return
  }

  const repository = repositoriesStore.resolve(repoFromUrl)

  if (!repository) {
    return
  }

  selectedRepository.value = repository.fullName
  selectRepository(selectedRepository.value)
}

watch(
  current,
  (nextRepository) => {
    selectedRepository.value = nextRepository?.fullName ?? ''
  },
  { immediate: true }
)

watch(selectedRepository, () => {
  selectionError.value = null
})

watch(query, () => {
  syncUrlQuery()
})

applyInitialRepositoryFromUrl()
</script>

<template>
  <div class="app-header">
    <RouterLink :to="{ name: 'home' }" class="app-header__brand" aria-label="Go to home">
      <span class="app-header__logo" aria-hidden="true">IP</span>
      <span class="app-header__title">Implementation Plan Viewer</span>
    </RouterLink>

    <nav class="app-header__nav" aria-label="Primary navigation">
      <BaseButton :to="{ name: 'home' }">Home</BaseButton>
      <BaseButton :to="plansLocation">Plans</BaseButton>
    </nav>

    <div class="app-header__controls">
      <RepositorySelector
        v-model="selectedRepository"
        :repositories="sortedByPlanCount"
        @select="selectRepository"
      />
      <RepositoryStats :repository="current" />
      <p
        v-if="selectionError"
        class="app-header__error"
        role="alert"
        data-testid="app-header-error"
      >
        {{ selectionError }}
      </p>

      <BaseButton
        icon
        class="app-header__search-toggle"
        data-testid="search-toggle"
        aria-controls="global-search"
        :aria-expanded="mobileSearchOpen ? 'true' : 'false'"
        aria-label="Toggle search input"
        @click="mobileSearchOpen = !mobileSearchOpen"
      >
        🔍
      </BaseButton>

      <label class="sr-only" for="global-search">Search plans</label>
      <BaseInput
        id="global-search"
        v-model="query"
        type="search"
        data-testid="global-search"
        class="app-header__search"
        :class="{ 'app-header__search--open': mobileSearchOpen }"
        placeholder="Search plans"
        @keydown.enter="flush"
      />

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
.app-header {
  position: sticky;
  top: 0;
  z-index: var(--z-sticky);
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
  align-items: center;
  height: var(--header-height);
  padding: 0 var(--space-6);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}

.app-header__brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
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

.app-header__nav {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}

.app-header__controls {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  flex: 1;
  max-width: 700px;
}

.app-header__error {
  position: absolute;
  top: 100%;
  right: var(--space-6);
  margin-top: var(--space-2);
  border-radius: var(--radius-default);
  padding: var(--space-2) var(--space-3);
  background: var(--color-error-tint);
  color: var(--color-on-error-tint);
  font-size: var(--text-body-small);
  box-shadow: var(--shadow-md);
}

.app-header__search {
  flex: 1 1 180px;
  min-width: 180px;
}

.app-header__search-toggle {
  display: none;
}

@media (max-width: 1024px) {
  .app-header {
    height: auto;
    padding: var(--space-3) var(--space-4);
    align-items: flex-start;
  }

  .app-header__controls {
    width: 100%;
    margin-left: 0;
    flex-wrap: wrap;
  }

  .app-header__search-toggle {
    display: inline-block;
  }

  .app-header__search {
    display: none;
  }

  .app-header__search--open {
    display: block;
    flex: 1 1 100%;
  }
}
</style>
