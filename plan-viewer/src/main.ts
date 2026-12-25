import { createApp } from 'vue'

// Only the characters and weights the app needs. Other characters use the system font.
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/jetbrains-mono/latin-400.css'

import './assets/styles/design-tokens.css'
import './assets/styles/global.css'
import './assets/styles/loading.css'
import './assets/styles/markdown.css'

import App from './App.vue'
import { loadData } from './bootstrap/loadData'
import { createAppRouter } from './router'
import pinia, { useAppStatusStore } from './stores'

const app = createApp(App)

app.use(pinia)

const dataLoading = loadData()
const router = createAppRouter({ loadData: () => dataLoading })

app.config.errorHandler = (error) => useAppStatusStore().failUnexpectedly(error)

app.use(router).mount('#app')
