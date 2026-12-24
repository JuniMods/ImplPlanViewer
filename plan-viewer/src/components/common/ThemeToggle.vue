<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed } from 'vue'

import { useThemeStore } from '../../stores'
import { ThemeMode } from '../../types'
import { BaseButton } from '../ui'

const themeStore = useThemeStore()
const { mode } = storeToRefs(themeStore)

const themeDetails = computed(() => {
  if (mode.value === ThemeMode.LIGHT) {
    return {
      icon: '☀️',
      label: 'Switch theme (current: light)',
    }
  }

  if (mode.value === ThemeMode.DARK) {
    return {
      icon: '🌙',
      label: 'Switch theme (current: dark)',
    }
  }

  return {
    icon: '🖥️',
    label: 'Switch theme (current: system)',
  }
})
</script>

<template>
  <BaseButton
    icon
    data-testid="theme-toggle"
    :aria-label="themeDetails.label"
    @click="themeStore.toggleMode"
  >
    {{ themeDetails.icon }}
  </BaseButton>
</template>
