<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'

import ErrorBoundary from './components/common/ErrorBoundary.vue'
import AppFooter from './components/common/AppFooter.vue'
import AppHeader from './components/common/AppHeader.vue'
import LoadingSkeleton from './components/common/LoadingSkeleton.vue'
import { useTheme } from './composables'
import { focusHeading } from './router/navigationTarget'
import { useAppStatusStore } from './stores'
import ErrorView from './views/ErrorView.vue'

useTheme()

const route = useRoute()
const status = useAppStatusStore()
const main = ref<HTMLElement | null>(null)

watch(
  () => status.error,
  async (error) => {
    await nextTick()
    const focused = document.activeElement

    if (error) {
      // The page that the error replaces takes the focus with it.
      if (focused === document.body) {
        main.value?.focus({ preventScroll: true })
      }
      return
    }

    // The router only sets the focus on a new page, but this one may have been there all along.
    // Then the focus is on something around the page. WebKit does not even focus a clicked link.
    const heading = main.value?.querySelector('h1') ?? null
    if (main.value && focused !== heading && focused?.contains(heading)) {
      focusHeading(main.value)
    }
  }
)
</script>

<template>
  <div class="app-layout">
    <!-- Sets the focus itself: following the link would add its target to the address. -->
    <a href="#main-content" class="app-layout__skip-link" @click.prevent="main?.focus()"
      >Skip to main content</a
    >

    <header class="app-layout__header">
      <slot name="header">
        <AppHeader />
      </slot>
    </header>

    <main id="main-content" ref="main" class="app-layout__main" tabindex="-1">
      <ErrorBoundary title-tag="h1" :reset-key="route.fullPath">
        <ErrorView v-if="status.error" :error="status.error" />
        <template v-else>
          <LoadingSkeleton v-if="status.isLoading" />
          <RouterView v-slot="{ Component }">
            <component :is="Component" v-show="!status.isLoading" class="app-layout__view" />
          </RouterView>
        </template>
      </ErrorBoundary>
    </main>

    <footer class="app-layout__footer">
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

/* Sticks to `.app-layout`, which is as high as the page. */
.app-layout__header {
  position: sticky;
  top: 0;
  z-index: var(--z-sticky);
}

.app-layout__main {
  flex: 1;
  min-height: 0;
  padding: var(--space-6);
}

/* Only the skip link and page changes set this focus. A ring around the page would not help. */
.app-layout__main:focus-visible {
  outline: none;
}

.app-layout__view {
  animation: app-layout-view-enter var(--transition-normal);
}

@keyframes app-layout-view-enter {
  from {
    opacity: 0;
  }
}

.app-layout__skip-link {
  position: fixed;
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

@media print {
  .app-layout__header,
  .app-layout__footer,
  .app-layout__skip-link {
    display: none;
  }

  .app-layout__main {
    padding: 0;
  }
}
</style>
