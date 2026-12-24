import { createApp } from 'vue'

// Only the characters and weights the app needs. Other characters use the system font.
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/jetbrains-mono/latin-400.css'

import './assets/styles/design-tokens.css'
import './assets/styles/global.css'
import './assets/styles/markdown.css'

import App from './App.vue'
import router from './router'
import { initializeStoresFromBundledManifests } from './bootstrap/storeInitialization'
import pinia from './stores'
import { getAnalyticsConfig, registerPageViewTracking } from './utils/analytics'

const app = createApp(App)

app.use(pinia).use(router)

const initialization = initializeStoresFromBundledManifests(pinia)

if (
  !initialization.repositoriesLoaded ||
  (initialization.repositoriesCount > 0 && initialization.repositoryPlansLoaded === 0)
) {
  void router.replace({
    name: 'error',
    query: {
      message: initialization.issues.join('; ') || 'Manifest data is missing or invalid.',
    },
  })
}

app.config.errorHandler = (error) => {
  console.error('Unhandled application error', error)
  const message = error instanceof Error ? error.message : 'Unexpected application error.'
  void router.replace({
    name: 'error',
    query: { message },
  })
}

// Pass the values one by one: handing over import.meta.env would inline every exposed variable.
registerPageViewTracking(
  router,
  getAnalyticsConfig({
    VITE_ANALYTICS_ENABLED: import.meta.env.VITE_ANALYTICS_ENABLED,
    VITE_ANALYTICS_MEASUREMENT_ID: import.meta.env.VITE_ANALYTICS_MEASUREMENT_ID,
  })
)

app.mount('#app')
