<script setup lang="ts">
import { computed } from 'vue'

import { splitMatches } from '../../utils/formatters/text'

const props = defineProps<{
  text: string
  /** Every occurrence of this text is marked, regardless of upper and lower case. */
  query: string
}>()

const parts = computed(() => splitMatches(props.text, props.query))
</script>

<template>
  <template v-for="({ text: part, isMatch }, index) in parts" :key="index">
    <mark v-if="isMatch" class="highlighted-text__match">{{ part }}</mark>
    <template v-else>{{ part }}</template>
  </template>
</template>

<style scoped>
.highlighted-text__match {
  border-radius: var(--radius-sm);
  background: var(--color-warning-tint);
  color: var(--color-on-warning-tint);
}
</style>
