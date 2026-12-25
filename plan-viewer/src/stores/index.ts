import { createPinia } from 'pinia'

const pinia = createPinia()

export default pinia

export { usePlansStore } from './plans'
export { useRepositoriesStore } from './repositories'
export { usePlanListStore } from './planList'

export { useThemeStore } from './theme'
