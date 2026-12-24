import {
  createMemoryHistory,
  createRouter,
  createWebHistory,
  type RouteLocationNamedRaw,
  type RouteLocationNormalized,
  type RouteRecordRaw,
  type RouterHistory,
} from 'vue-router'

import { usePlansStore, useRepositoriesStore } from '../stores'
import type { PlanMetadata, Repository } from '../types'
import { getPlanLocation, getRepositoryLocation } from '../utils'
import ErrorView from '../views/ErrorView.vue'
import { recoverFromMissingChunks } from './chunkRecovery'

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

interface RouteTarget {
  repository: Repository
  plan: PlanMetadata | null
  location: RouteLocationNamedRaw
}

const getParam = (route: RouteLocationNormalized, name: string): string => {
  const value = route.params[name]
  return typeof value === 'string' ? value : ''
}

const resolveRepositoryTarget = (value: string): RouteTarget | null => {
  const repository = useRepositoriesStore().resolve(value)
  return repository ? { repository, plan: null, location: getRepositoryLocation(repository) } : null
}

const resolvePlanTarget = (repositoryValue: string, planId: string): RouteTarget | null => {
  const plansStore = usePlansStore()
  const repository = useRepositoriesStore().resolve(repositoryValue)
  const plan = repository ? plansStore.resolve(repository.fullName, planId) : null
  const location =
    repository && plan
      ? getPlanLocation(repository, plansStore.plansByRepository(repository.fullName), plan)
      : null

  return repository && plan && location ? { repository, plan, location } : null
}

/** Finds the repository and plan of a route, including links in the old format. */
const resolveTarget = (route: RouteLocationNormalized): RouteTarget | null => {
  const owner = getParam(route, 'owner')
  const repo = getParam(route, 'repo')

  switch (route.name) {
    case 'legacy-repository':
      return resolveRepositoryTarget(getParam(route, 'repoId'))
    case 'repository':
      return resolveRepositoryTarget(`${owner}/${repo}`) ?? resolvePlanTarget(owner, repo)
    case 'plan-detail':
      return resolvePlanTarget(`${owner}/${repo}`, getParam(route, 'planId'))
    default:
      return null
  }
}

const DATA_ROUTES = new Set<unknown>(['legacy-repository', 'repository', 'plan-detail'])

const resolveTitle = (route: RouteLocationNormalized): string => {
  const target = resolveTarget(route)

  if (!target) {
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
  })

  router.beforeEach((to) => {
    if (!DATA_ROUTES.has(to.name)) {
      return true
    }

    const target = resolveTarget(to)

    if (!target) {
      return { name: 'not-found' }
    }

    // One address per plan: old links and other spellings lead to the canonical path.
    return router.resolve(target.location).path === to.path
      ? true
      : { ...target.location, query: to.query, hash: to.hash }
  })

  router.afterEach((to, from, failure) => {
    if (failure) {
      return
    }

    if (typeof document !== 'undefined') {
      document.title = resolveTitle(to)
    }

    // The browser has already scrolled to the section of an in-page link.
    if (to.hash && to.path === from.path) {
      return
    }

    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0)
    }
  })

  recoverFromMissingChunks(router)

  return router
}

const router = createAppRouter(createDefaultHistory())

export default router
