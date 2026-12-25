<script setup lang="ts">
import { computed } from 'vue'

import type { ProposedChange, ScopeArea } from '../../types'
import { ScopeAreaChangeType } from '../../types'
import { findScopeAreaChange } from '../../utils/parsers/scopeAreas'
import { BaseCard } from '../ui'

const props = withDefaults(
  defineProps<{
    scopeAreas?: ScopeArea[]
    /** Areas that belong to one of these changes can be selected. */
    changes?: ProposedChange[]
  }>(),
  { scopeAreas: () => [], changes: () => [] }
)

const emit = defineEmits<{
  /** Index of the change that belongs to the selected area. */
  'select-change': [index: number]
}>()

const GROUPS = [
  { id: 'add', changeType: ScopeAreaChangeType.ADD, label: 'Add', symbol: '+' },
  { id: 'modify', changeType: ScopeAreaChangeType.MODIFY, label: 'Modify', symbol: '~' },
  { id: 'remove', changeType: ScopeAreaChangeType.REMOVE, label: 'Remove', symbol: '−' },
  { id: 'unknown', changeType: undefined, label: 'Kind of change unknown', symbol: '?' },
]

const formatCount = (count: number, noun: string): string =>
  `${count} ${noun}${count === 1 ? '' : 's'}`

const areas = computed(() =>
  props.scopeAreas
    .map((area) => ({ ...area, changeIndex: findScopeAreaChange(area, props.changes) }))
    .sort((left, right) => right.mentions - left.mentions)
)

const groups = computed(() =>
  GROUPS.map((group) => ({
    ...group,
    areas: areas.value.filter(({ changeType }) => changeType === group.changeType),
  })).filter((group) => group.areas.length > 0)
)

const isSelectable = computed(() => areas.value.some(({ changeIndex }) => changeIndex >= 0))
</script>

<template>
  <BaseCard class="scope-impact-map" data-testid="scope-impact-map">
    <h2>Scope Impact Map</h2>

    <p
      v-if="areas.length === 0"
      class="scope-impact-map__hint"
      data-testid="scope-impact-map-empty"
    >
      This plan names no areas in its scope or proposed changes.
    </p>
    <p v-else class="scope-impact-map__hint" data-testid="scope-impact-map-summary">
      {{ formatCount(areas.length, 'area') }}. The kind of change is derived from the wording of the
      plan.
      <template v-if="isSelectable">Select an underlined area to open its change.</template>
    </p>

    <section
      v-for="group in groups"
      :key="group.id"
      class="scope-impact-map__group"
      :class="`scope-impact-map__group--${group.id}`"
      :data-testid="`scope-impact-map-${group.id}`"
    >
      <h3 class="scope-impact-map__heading">
        <span class="scope-impact-map__symbol" aria-hidden="true">{{ group.symbol }}</span>
        {{ group.label }} ({{ group.areas.length }})
      </h3>

      <ul class="scope-impact-map__areas" role="list">
        <li v-for="area in group.areas" :key="area.name" class="scope-impact-map__area">
          <button
            v-if="area.changeIndex >= 0"
            type="button"
            class="scope-impact-map__name scope-impact-map__name--selectable"
            @click="emit('select-change', area.changeIndex)"
          >
            {{ area.name }}
          </button>
          <span v-else class="scope-impact-map__name">{{ area.name }}</span>
          <span
            class="scope-impact-map__mentions"
            :class="{ 'scope-impact-map__mentions--repeated': area.mentions > 1 }"
          >
            {{ formatCount(area.mentions, 'mention') }}
          </span>
        </li>
      </ul>
    </section>
  </BaseCard>
</template>

<style scoped>
.scope-impact-map__hint {
  color: var(--color-text-secondary);
}

.scope-impact-map__group {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-2);
  margin-top: var(--space-1);
}

.scope-impact-map__heading {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-h4);
  line-height: var(--line-height-h4);
}

.scope-impact-map__symbol {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: var(--radius-sm);
  background: var(--color-neutral-tint);
  color: var(--color-on-neutral-tint);
}

.scope-impact-map__group--add .scope-impact-map__symbol {
  background: var(--color-success-tint);
  color: var(--color-on-success-tint);
}

.scope-impact-map__group--modify .scope-impact-map__symbol {
  background: var(--color-warning-tint);
  color: var(--color-on-warning-tint);
}

.scope-impact-map__group--remove .scope-impact-map__symbol {
  background: var(--color-error-tint);
  color: var(--color-on-error-tint);
}

.scope-impact-map__areas {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
  gap: var(--space-2);
  padding: 0;
  list-style: none;
}

.scope-impact-map__area {
  position: relative;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-default);
  padding: var(--space-2) var(--space-3);
  background: var(--color-surface-inset);
}

/* Names are never cut off, not even without a space to break at. */
.scope-impact-map__name {
  min-width: 0;
  overflow-wrap: anywhere;
}

.scope-impact-map__name--selectable {
  border: 0;
  padding: 0;
  background: none;
  color: var(--color-primary);
  text-align: start;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
  transition: color var(--transition-fast);
}

.scope-impact-map__name--selectable:hover {
  color: var(--color-primary-hover);
}

/* Stretches the button over the whole box, including its border. */
.scope-impact-map__name--selectable::after {
  content: '';
  position: absolute;
  inset: -1px;
  border: 1px solid transparent;
  border-radius: var(--radius-default);
}

.scope-impact-map__name--selectable:hover::after {
  border-color: var(--color-primary);
}

.scope-impact-map__name--selectable:focus-visible {
  outline: none;
}

.scope-impact-map__name--selectable:focus-visible::after {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.scope-impact-map__mentions {
  flex-shrink: 0;
  color: var(--color-text-muted);
  font-size: var(--text-caption);
}

.scope-impact-map__mentions--repeated {
  color: var(--color-text);
  font-weight: var(--font-weight-semibold);
}

@media print {
  /* `BaseCard` is no grid in print, so its gap is missing between the groups. */
  .scope-impact-map__group {
    margin-top: var(--space-4);
  }

  .scope-impact-map__area {
    break-inside: avoid;
  }
}
</style>
