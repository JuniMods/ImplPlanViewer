import {
  createMemoryHistory,
  createRouter,
  createWebHistory,
  type RouteLocation,
  type RouteRecordRaw,
  type RouterHistory,
} from 'vue-router'

import { useRepositoriesStore } from '../stores'
import { trackLoading } from './loadingIndicator'
import { handleNavigationErrors } from './navigationErrors'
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

/** The address of a plan whose repository could not be loaded. The page explains that. */
const isPlanUnavailable = ({ name, params }: RouteLocation): boolean =>
  name === 'plan-detail' &&
  useRepositoriesStore().resolve(`${String(params.owner)}/${String(params.repo)}`)?.loadStatus ===
    'failed'

export interface AppRouterOptions {
  history?: RouterHistory
  /** Resolves when the stores are filled. Before that nobody can tell which addresses exist. */
  loadData?: () => Promise<void>
}

export const createAppRouter = ({
  history = createDefaultHistory(),
  loadData = () => Promise.resolve(),
}: AppRouterOptions = {}) => {
  const router = createRouter({
    history,
    routes,
    scrollBehavior: showNavigationTarget,
  })

  // Both must know a navigation before a guard can fail. Otherwise they take its error for an old one.
  trackLoading(router)
  handleNavigationErrors(router)

  // A guard of its own: after `await`, the next one could no longer find the stores of its app.
  router.beforeEach(async () => {
    await loadData()
  })

  router.beforeEach((to) => {
    if (!DATA_ROUTES.has(to.name)) {
      return true
    }

    const target = resolveTarget(to)

    if (!target) {
      return isPlanUnavailable(to) ? true : { name: 'not-found' }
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

  return router
}
