<script setup lang="ts">
import { computed } from 'vue'

import { usePlansStore, useRepositoriesStore } from '../../stores'
import type { Repository } from '../../types'
import { BaseCard, BaseDisclosure } from '../ui'
import ReloadButton from './ReloadButton.vue'

const props = defineProps<{
  /** Repositories of the shown list. */
  repositories: Repository[]
}>()

const plansStore = usePlansStore()
const repositoriesStore = useRepositoriesStore()

const isFailed = ({ loadStatus }: Repository): boolean => loadStatus === 'failed'

const failedNames = computed(() =>
  props.repositories.filter(isFailed).map(({ fullName }) => fullName)
)

/** Messages about one plan are part of the page of this plan. */
const getPipelineMessages = (repository: Repository): string[] => {
  const validation = plansStore.validationByRepository[repository.fullName]
  if (!validation || isFailed(repository)) {
    return []
  }

  const paths = plansStore.plansByRepository(repository.fullName).map(({ path }) => path)
  return [
    ...validation.errors,
    ...validation.warnings.filter(
      (message) => !paths.some((path) => message.startsWith(`${path}: `))
    ),
  ]
}

const groups = computed(() => {
  const names = new Set<string | null>(repositoriesStore.all.map(({ fullName }) => fullName))

  return [
    ...props.repositories.map((repository) => ({
      name: repository.fullName,
      messages: [
        ...getPipelineMessages(repository),
        ...plansStore.issues
          .filter((issue) => issue.repository === repository.fullName)
          .map(({ message }) => message),
      ],
    })),
    {
      name: 'Plan data',
      // These belong to no list, e.g. because the entry of the repository is invalid.
      messages: plansStore.issues
        .filter(({ repository }) => !names.has(repository))
        .map(({ message }) => message),
    },
  ].filter(({ messages }) => messages.length > 0)
})

const messageCount = computed(() =>
  groups.value.reduce((sum, { messages }) => sum + messages.length, 0)
)
</script>

<template>
  <section
    v-if="failedNames.length > 0 || messageCount > 0"
    class="data-notices"
    aria-label="Problems with the plan data"
    data-testid="data-notices"
  >
    <div
      v-if="failedNames.length > 0"
      class="data-notices__failed"
      data-testid="failed-repositories"
    >
      <p>
        The plans of <strong>{{ failedNames.join(', ') }}</strong> could not be loaded when this
        site was last updated. They appear again after the next successful update.
      </p>
      <ReloadButton />
    </div>

    <BaseCard v-if="messageCount > 0" as="div" padding="none">
      <BaseDisclosure data-testid="data-messages">
        <template #summary>
          <span>Some plan data is missing or incomplete ({{ messageCount }})</span>
        </template>
        <dl class="data-notices__groups">
          <template v-for="{ name, messages } in groups" :key="name">
            <dt>{{ name }}</dt>
            <dd v-for="(message, index) in messages" :key="index">{{ message }}</dd>
          </template>
        </dl>
      </BaseDisclosure>
    </BaseCard>
  </section>
</template>

<style scoped>
.data-notices {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-3);
}

.data-notices__failed {
  display: grid;
  gap: var(--space-3);
  border-radius: var(--radius-default);
  padding: var(--space-3) var(--space-4);
  background: var(--color-error-tint);
  color: var(--color-on-error-tint);
  overflow-wrap: anywhere;
}

.data-notices__groups dt:not(:first-child) {
  margin-top: var(--space-3);
}

.data-notices__groups dt {
  font-weight: var(--font-weight-semibold);
}

.data-notices__groups dd {
  color: var(--color-text-secondary);
  font-size: var(--text-body-small);
  overflow-wrap: anywhere;
}
</style>
