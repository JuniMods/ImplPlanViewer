import { createPinia } from 'pinia'

const pinia = createPinia()

export default pinia

export { useAppStatusStore, type AppError } from './appStatus'
export { usePlansStore } from './plans'
export { useRepositoriesStore } from './repositories'
export { usePlanListStore } from './planList'

export { useThemeStore } from './theme'
