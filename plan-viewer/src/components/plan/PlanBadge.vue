<script setup lang="ts">
import { computed } from 'vue'

import {
  getPriorityBadgeStyle,
  getTypeBadgeStyle,
  type BadgeStyle,
} from '../../utils/formatters/badge'
import HighlightedText from './HighlightedText.vue'

type PlanBadgeKind = 'type' | 'priority' | 'scope'

interface PlanBadgeProps {
  kind: PlanBadgeKind
  value?: string | null
  /** Search text to mark. */
  highlight?: string
}

const props = withDefaults(defineProps<PlanBadgeProps>(), { value: '', highlight: '' })

const normalizedValue = computed(() => props.value?.trim() ?? '')

const scopeBadgeStyle = computed<BadgeStyle>(() => ({
  label: normalizedValue.value || 'Unknown Scope',
  color: 'plan-scope',
  variant: 'outlined',
}))

const badgeStyle = computed<BadgeStyle>(() => {
  if (props.kind === 'type') {
    return getTypeBadgeStyle(normalizedValue.value)
  }

  if (props.kind === 'priority') {
    return getPriorityBadgeStyle(normalizedValue.value)
  }

  return scopeBadgeStyle.value
})
</script>

<template>
  <span
    class="plan-badge"
    :class="[
      `plan-badge--${badgeStyle.variant}`,
      `plan-badge--${badgeStyle.color}`,
      `plan-badge--${kind}`,
    ]"
    data-testid="plan-badge"
  >
    <HighlightedText :text="badgeStyle.label" :query="highlight" />
  </span>
</template>

<style scoped>
.plan-badge {
  display: inline-block;
  max-width: 100%;
  min-height: 22px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  padding: 2px var(--space-2);
  font-size: var(--text-overline);
  font-weight: var(--font-weight-semibold);
  line-height: var(--line-height-caption);
  overflow-wrap: anywhere;
  letter-spacing: var(--letter-spacing-wide);
  text-transform: uppercase;
}

.plan-badge--plan-feature,
.plan-badge--priority-low {
  color: var(--color-on-success-tint);
  background: var(--color-success-tint);
}

.plan-badge--plan-enhancement,
.plan-badge--plan-scope {
  color: var(--color-on-primary-tint);
  background: var(--color-primary-tint);
}

.plan-badge--plan-bug,
.plan-badge--priority-critical {
  color: var(--color-on-error-tint);
  background: var(--color-error-tint);
}

.plan-badge--plan-refactor,
.plan-badge--priority-high {
  color: var(--color-on-warning-tint);
  background: var(--color-warning-tint);
}

.plan-badge--priority-medium {
  color: var(--color-on-info-tint);
  background: var(--color-info-tint);
}

.plan-badge--plan-chore {
  color: var(--color-on-neutral-tint);
  background: var(--color-neutral-tint);
}

/* Unknown values */
.plan-badge--grey {
  color: var(--color-text-secondary);
  border-color: var(--color-border-strong);
}
</style>
