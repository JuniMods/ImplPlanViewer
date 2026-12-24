<script setup lang="ts">
import { computed, watch } from 'vue'

import type { Repository } from '../../types'
import { findRepository } from '../../utils'
import { BaseInput } from '../ui'

const props = withDefaults(
  defineProps<{
    repositories: Repository[]
    modelValue: string
    disabled?: boolean
  }>(),
  {
    disabled: false,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  select: [value: string]
}>()

const inputValue = computed({
  get: () => props.modelValue,
  set: (value: string) => {
    emit('update:modelValue', value)
  },
})

const inputPlaceholder = computed(() =>
  props.repositories.length === 0 ? 'No repositories available' : 'Select repository'
)

const isDisabled = computed(() => props.disabled || props.repositories.length === 0)

/** Unknown and ambiguous input stays as typed, so the parent can reject it. */
const normalizeSelection = (value: string): string =>
  findRepository(props.repositories, value)?.fullName ?? value

const emitSelection = (value: string): void => {
  const normalized = normalizeSelection(value)
  if (normalized !== value) {
    emit('update:modelValue', normalized)
  }
  emit('select', normalized)
}

watch(
  () => props.modelValue,
  (value) => {
    if (!value) {
      return
    }

    const normalized = normalizeSelection(value)
    if (normalized !== value) {
      emit('update:modelValue', normalized)
    }
  },
  { immediate: true }
)
</script>

<template>
  <div class="repository-selector">
    <label class="sr-only" for="repository-select">Repository</label>
    <BaseInput
      id="repository-select"
      v-model="inputValue"
      data-testid="repository-select"
      type="text"
      list="repository-select-options"
      :placeholder="inputPlaceholder"
      :disabled="isDisabled"
      autocomplete="off"
      @change="emitSelection(inputValue)"
      @keydown.enter.prevent="emitSelection(inputValue)"
    />

    <datalist id="repository-select-options">
      <option v-if="repositories.length === 0" value="">No repositories available</option>
      <option v-for="repository in repositories" :key="repository.id" :value="repository.fullName">
        {{ repository.name }} ({{ repository.planCount }})
      </option>
    </datalist>
  </div>
</template>

<style scoped>
.repository-selector {
  max-width: 256px;
}
</style>
