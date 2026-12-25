<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed } from 'vue'

import { useThemeStore } from '../../stores'
import { ThemeMode } from '../../types'
import { BaseButton, BaseIcon } from '../ui'

const themeStore = useThemeStore()
const { mode } = storeToRefs(themeStore)

const themeDetails = computed(() => {
  if (mode.value === ThemeMode.LIGHT) {
    return { icon: 'sun', label: 'Switch theme (current: light)' } as const
  }

  if (mode.value === ThemeMode.DARK) {
    return { icon: 'moon', label: 'Switch theme (current: dark)' } as const
  }

  return { icon: 'monitor', label: 'Switch theme (current: system)' } as const
})
</script>

<template>
  <BaseButton
    icon
    data-testid="theme-toggle"
    :aria-label="themeDetails.label"
    :title="themeDetails.label"
    @click="themeStore.toggleMode"
  >
    <BaseIcon :name="themeDetails.icon" />
  </BaseButton>
</template>
