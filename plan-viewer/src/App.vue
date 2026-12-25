<script setup lang="ts">
import { RouterView } from 'vue-router'

import ErrorBoundary from './components/common/ErrorBoundary.vue'
import AppFooter from './components/common/AppFooter.vue'
import AppHeader from './components/common/AppHeader.vue'
import { useTheme } from './composables'

useTheme()
</script>

<template>
  <div class="app-layout">
    <a href="#main-content" class="app-layout__skip-link">Skip to main content</a>

    <header>
      <slot name="header">
        <AppHeader />
      </slot>
    </header>

    <main id="main-content" class="app-layout__main" tabindex="-1">
      <ErrorBoundary>
        <RouterView />
      </ErrorBoundary>
    </main>

    <footer>
      <slot name="footer">
        <AppFooter />
      </slot>
    </footer>
  </div>
</template>

<style scoped>
.app-layout {
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  max-width: var(--container-width);
  margin: 0 auto;
}

.app-layout__main {
  flex: 1;
  min-height: 0;
  padding: var(--space-6);
}

.app-layout__skip-link {
  position: absolute;
  left: -9999px;
  top: var(--space-2);
  z-index: var(--z-dropdown);
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-default);
  padding: var(--space-2) var(--space-3);
  box-shadow: var(--shadow-sm);
  font-size: var(--text-body-small);
}

.app-layout__skip-link:focus-visible {
  left: var(--space-3);
}

@media (max-width: 1024px) {
  .app-layout__main {
    padding: var(--space-4);
  }
}
</style>
