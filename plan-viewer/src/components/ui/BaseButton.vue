<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

const props = withDefaults(
  defineProps<{
    /** Renders a link to this route instead of a button. */
    to?: RouteLocationRaw
    /** Renders a plain link instead of a button. */
    href?: string
    disabled?: boolean
    /** Square button for a single icon. Needs an `aria-label`. */
    icon?: boolean
  }>(),
  { to: undefined, href: undefined, disabled: false, icon: false }
)

const tag = computed(() => {
  if (props.disabled) {
    return 'button'
  }

  return props.to ? RouterLink : props.href ? 'a' : 'button'
})

const attributes = computed(() => {
  if (tag.value === 'button') {
    return { type: 'button', disabled: props.disabled }
  }

  return props.to ? { to: props.to } : { href: props.href }
})
</script>

<template>
  <component
    :is="tag"
    v-bind="attributes"
    class="base-button"
    :class="{ 'base-button--icon': icon }"
  >
    <slot />
  </component>
</template>

<style scoped>
.base-button {
  display: inline-block;
  flex-shrink: 0;
  max-width: 100%;
  height: 32px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-default);
  padding: 0 var(--space-4);
  overflow: hidden;
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--text-body-small);
  font-weight: var(--font-weight-medium);
  line-height: 30px;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.base-button--icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  padding: 0;
}

.base-button:not(:disabled):hover {
  background: var(--color-surface-hover);
}

.base-button:not(:disabled):active {
  background: var(--color-surface-active);
}

.base-button:disabled {
  color: var(--color-text-muted);
  opacity: 0.6;
  cursor: not-allowed;
}

@media print {
  .base-button {
    display: none;
  }
}
</style>
