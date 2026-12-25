<script setup lang="ts">
import { computed } from 'vue'

import type { Repository } from '../../types'
import { formatDate } from '../../utils'
import { BaseButton, BaseCard } from '../ui'

const props = withDefaults(
  defineProps<{
    repository: Repository | null
    compact?: boolean
  }>(),
  {
    compact: false,
  }
)

const hasRepository = computed(() => props.repository !== null)

const repositoryDescription = computed(() => {
  const description = props.repository?.description?.trim()
  return description?.length ? description : 'No description provided.'
})

const repositoryTopics = computed(
  () => props.repository?.topics.filter((topic) => topic.trim().length > 0) ?? []
)

const updatedAt = computed(() => formatDate(props.repository?.updatedAt))

const visibilityLabel = computed(() => (props.repository?.private ? 'Private' : 'Public'))
</script>

<template>
  <BaseCard
    as="article"
    :padding="compact ? 'compact' : 'default'"
    class="repository-card"
    data-testid="repository-card"
  >
    <template v-if="hasRepository && repository">
      <header class="repository-card__header">
        <h2 class="repository-card__name">{{ repository.name }}</h2>
        <span class="repository-card__badge">{{ visibilityLabel }}</span>
      </header>

      <p class="repository-card__full-name">{{ repository.fullName }}</p>
      <p>{{ repositoryDescription }}</p>

      <dl class="repository-card__meta">
        <div>
          <dt>Plans</dt>
          <dd>{{ repository.loadStatus === 'failed' ? 'Not loaded' : repository.planCount }}</dd>
        </div>
        <div>
          <dt>Default branch</dt>
          <dd>{{ repository.defaultBranch }}</dd>
        </div>
        <div>
          <dt>Updated</dt>
          <dd>{{ updatedAt || 'Unknown' }}</dd>
        </div>
      </dl>

      <ul v-if="repository.archived || repository.disabled" class="repository-card__states">
        <li v-if="repository.archived">Archived</li>
        <li v-if="repository.disabled">Disabled</li>
      </ul>

      <p v-if="repositoryTopics.length === 0" class="repository-card__topics-empty">No topics</p>
      <ul v-else class="repository-card__topics" aria-label="Repository topics">
        <li v-for="topic in repositoryTopics" :key="topic">{{ topic }}</li>
      </ul>

      <BaseButton
        :href="repository.htmlUrl"
        target="_blank"
        rel="noreferrer noopener"
        class="repository-card__link"
      >
        Open repository
      </BaseButton>
    </template>

    <p v-else class="repository-card__empty">Select a repository to view details.</p>
  </BaseCard>
</template>

<style scoped>
.repository-card__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
}

.repository-card__name {
  min-width: 0;
  font-size: var(--text-h3);
  line-height: var(--line-height-h3);
}

.repository-card__full-name,
.repository-card__topics-empty,
.repository-card__empty {
  color: var(--color-text-secondary);
}

.repository-card__meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-2);
}

.repository-card__meta dt {
  font-size: var(--text-caption);
  color: var(--color-text-secondary);
}

.repository-card__meta dd {
  font-weight: var(--font-weight-semibold);
}

.repository-card__states,
.repository-card__topics {
  padding: 0;
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.repository-card__badge,
.repository-card__states li,
.repository-card__topics li {
  min-width: 0;
  border-radius: var(--radius-sm);
  padding: 0 var(--space-2);
  font-size: var(--text-caption);
  line-height: 22px;
  background: var(--color-neutral-tint);
  color: var(--color-on-neutral-tint);
}

.repository-card__badge {
  flex-shrink: 0;
}

.repository-card__link {
  justify-self: start;
}
</style>
