<script setup lang="ts">
import { computed, useId } from 'vue'

import type { Repository } from '../../types'
import { ALL_REPOSITORIES } from '../../utils'
import { BaseSelect } from '../ui'

const props = defineProps<{
  repositories: Repository[]
  /** `null` stands for all repositories. */
  selected: Repository | null
  isLoading?: boolean
}>()

const emit = defineEmits<{
  select: [repository: Repository | null]
}>()

const selectId = useId()

const value = computed({
  get: () => props.selected?.fullName ?? ALL_REPOSITORIES,
  set: (fullName) => {
    emit('select', props.repositories.find((entry) => entry.fullName === fullName) ?? null)
  },
})

const describe = ({ loadStatus, planCount, private: isPrivate }: Repository): string =>
  [loadStatus === 'failed' ? 'not loaded' : planCount, ...(isPrivate ? ['private'] : [])].join(', ')

const options = computed(() => {
  const planCount = props.repositories.reduce((sum, repository) => sum + repository.planCount, 0)

  return [
    {
      value: ALL_REPOSITORIES,
      label:
        props.repositories.length === 0
          ? props.isLoading
            ? 'Loading repositories…'
            : 'No repositories available'
          : `All repositories (${planCount})`,
    },
    ...props.repositories.map((repository) => ({
      value: repository.fullName,
      label: `${repository.fullName} (${describe(repository)})`,
    })),
  ]
})
</script>

<template>
  <div class="repository-selector">
    <label class="sr-only" :for="selectId">Repository</label>
    <BaseSelect
      :id="selectId"
      v-model="value"
      class="repository-selector__select"
      data-testid="repository-select"
      :options="options"
      :title="selected?.fullName"
      :disabled="repositories.length === 0"
    />
  </div>
</template>

<style scoped>
.repository-selector__select {
  width: 100%;
}
</style>
