import {
  createMemoryHistory,
  createRouter,
  createWebHistory,
  type RouteLocation,
  type RouteRecordRaw,
  type RouterHistory,
} from 'vue-router'

import ErrorView from '../views/ErrorView.vue'
import { recoverFromMissingChunks } from './chunkRecovery'
import { showNavigationTarget } from './navigationTarget'
import { trackPlanList } from './planListTracking'
import { resolveTarget } from './routeTarget'

const HomeView = () => import('../views/HomeView.vue')
const PlanDetailView = () => import('../views/PlanDetailView.vue')
const NotFoundView = () => import('../views/NotFoundView.vue')

const APP_TITLE = 'Implementation Plan Viewer'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { title: APP_TITLE },
  },
  {
    // Old links (`/:repoId`). The guard redirects them to `repository`.
    path: '/:repoId',
    name: 'legacy-repository',
    component: NotFoundView,
  },
  {
    // Old plan links (`/:repoId/:planId`) also match here. The guard redirects them to `plan-detail`.
    path: '/:owner/:repo',
    name: 'repository',
    component: HomeView,
  },
  {
    path: '/:owner/:repo/:planId',
    name: 'plan-detail',
    component: PlanDetailView,
  },
  {
    path: '/error',
    name: 'error',
    // Loaded with the app: it has to work when other view files are missing.
    component: ErrorView,
    meta: { title: 'Error' },
  },
  {
    path: '/404',
    name: 'not-found',
    component: NotFoundView,
    meta: { title: 'Not Found' },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/404',
  },
]

const DATA_ROUTES = new Set<unknown>(['home', 'legacy-repository', 'repository', 'plan-detail'])

const resolveTitle = (route: RouteLocation): string => {
  const target = resolveTarget(route)

  if (!target?.repository) {
    return typeof route.meta.title === 'string' ? route.meta.title : APP_TITLE
  }

  const { repository, plan } = target
  const planTitle = (plan as { title?: unknown } | null)?.title

  return plan
    ? `${typeof planTitle === 'string' && planTitle.trim() ? planTitle.trim() : 'Untitled plan'} – ${repository.fullName}`
    : `${repository.fullName} – ${APP_TITLE}`
}

const createDefaultHistory = (): RouterHistory =>
  typeof window === 'undefined'
    ? createMemoryHistory(import.meta.env.BASE_URL)
    : createWebHistory(import.meta.env.BASE_URL)

export const createAppRouter = (history: RouterHistory = createDefaultHistory()) => {
  const router = createRouter({
    history,
    routes,
    scrollBehavior: showNavigationTarget,
  })

  router.beforeEach((to) => {
    if (!DATA_ROUTES.has(to.name)) {
      return true
    }

    const target = resolveTarget(to)

    if (!target) {
      return { name: 'not-found' }
    }

    // One address per list and plan: old links and other spellings lead to the canonical one.
    const canonical = router.resolve(target.location)
    return canonical.path === to.path && canonical.query.repo === to.query.repo
      ? true
      : { ...target.location, hash: to.hash }
  })

  router.afterEach((to, _from, failure) => {
    if (!failure && typeof document !== 'undefined') {
      document.title = resolveTitle(to)
    }
  })

  trackPlanList(router)
  recoverFromMissingChunks(router)

  return router
}

const router = createAppRouter(createDefaultHistory())

export default router
