<script setup lang="ts">
import { computed, nextTick, onErrorCaptured, ref, watch, type PropType } from 'vue'

import { BaseButton } from '../ui'

const props = defineProps({
  title: {
    type: String,
    default: 'Something went wrong',
  },
  /** `h1` if the error takes the place of the heading of the page. */
  titleTag: {
    type: String as PropType<'h1' | 'h2'>,
    default: 'h2',
  },
  description: {
    type: String,
    default: 'An unexpected error occurred while rendering this section.',
  },
  resetLabel: {
    type: String,
    default: 'Try again',
  },
  error: {
    type: null as unknown as PropType<unknown | null>,
    default: null,
  },
  /** Tries again when it changes, e.g. because the page shows another plan. */
  resetKey: {
    type: String,
    default: '',
  },
})

const emit = defineEmits<{
  (event: 'error', error: unknown): void
  (event: 'reset'): void
}>()

const root = ref<HTMLElement | null>(null)
const capturedError = ref<unknown>(null)
const activeError = computed(() => props.error ?? capturedError.value)
const hasError = computed(() => activeError.value != null)
const errorDetails = computed(() => {
  const currentError = activeError.value

  if (currentError instanceof Error) {
    return currentError.message
  }

  if (typeof currentError === 'string' && currentError.trim()) {
    return currentError
  }

  return null
})

const reset = async () => {
  capturedError.value = null
  emit('reset')
  await nextTick()
  // The button is gone, so the focus would start at the top of the page again.
  root.value?.focus({ preventScroll: true })
}

watch(
  () => props.resetKey,
  () => {
    capturedError.value = null
  }
)

onErrorCaptured((error) => {
  console.error('Rendering failed', error)
  capturedError.value = error
  emit('error', error)
  return false
})
</script>

<template>
  <section ref="root" class="error-boundary" data-testid="error-boundary" tabindex="-1">
    <div
      v-if="hasError"
      class="error-boundary__fallback"
      data-testid="error-boundary-fallback"
      role="alert"
    >
      <slot name="fallback" :error="activeError" :reset="reset">
        <component :is="titleTag" class="error-boundary__title">{{ title }}</component>
        <p class="error-boundary__description">{{ description }}</p>
        <p v-if="errorDetails" class="error-boundary__details">{{ errorDetails }}</p>
        <BaseButton @click="reset">{{ resetLabel }}</BaseButton>
      </slot>
    </div>

    <div v-else class="error-boundary__content" data-testid="error-boundary-content">
      <slot />
    </div>
  </section>
</template>

<style scoped>
/* Only `reset` sets this focus. A ring around the content would not help. */
.error-boundary:focus-visible {
  outline: none;
}

/* The content stands here instead of in the grid around the boundary, so the gap has to as well. */
.error-boundary__content {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-6);
}

.error-boundary__fallback {
  display: grid;
  justify-items: center;
  gap: var(--space-3);
  border: 1px solid var(--color-error);
  border-radius: var(--radius-md);
  padding: var(--space-6) var(--space-4);
  margin: var(--space-4);
  text-align: center;
  background: var(--color-surface);
}

.error-boundary__title {
  font-size: var(--text-h3);
  line-height: var(--line-height-h3);
}

.error-boundary__description {
  color: var(--color-text-secondary);
}

.error-boundary__details {
  max-width: 100%;
  overflow-x: auto;
  border-radius: var(--radius-sm);
  padding: var(--space-2) var(--space-3);
  background: var(--color-error-tint);
  color: var(--color-on-error-tint);
  font-family: var(--font-mono);
  font-size: var(--text-code);
}

/* Same reason as in `BaseCard`. */
@media print {
  .error-boundary__content {
    display: block;
  }

  .error-boundary__content > :deep(* + *) {
    margin-top: var(--space-6);
  }
}
</style>
