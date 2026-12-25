import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest'

import { fillStores } from '../../../src/bootstrap/loadData'
import { MissingDataError } from '../../../src/bootstrap/missingDataError'
import { readManifests } from '../../../src/bootstrap/readManifests'
import { usePlansStore, useRepositoriesStore } from '../../../src/stores'
import { createPlan } from '../../support/createPlan'
import { createRepository } from '../../support/createRepository'

const ALPHA = 'acme/alpha'
const BETA = 'acme/beta'
const TIME = '2026-01-01T00:00:00.000Z'

const repositoriesFile = (repositories: unknown[], overrides = {}) => ({
  file: 'repositories.json',
  content: {
    version: '1.0.0',
    generatedAt: TIME,
    totalRepositories: repositories.length,
    repositories,
    ...overrides,
  },
})

const plansFile = (repository: string, plans: unknown[], overrides = {}) => ({
  file: `${repository.replace('/', '-')}-plans.json`,
  content: { repository, generatedAt: TIME, totalPlans: plans.length, plans, ...overrides },
})

const both = repositoriesFile([createRepository(1, ALPHA), createRepository(2, BETA)])
const alphaPlans = plansFile(ALPHA, [createPlan({ repository: ALPHA })])
const betaPlans = plansFile(BETA, [createPlan({ repository: BETA })])

describe('reading the manifests', () => {
  it('accepts valid files without a message', () => {
    const { repositories, plansManifests, issues } = readManifests([both, alphaPlans, betaPlans])

    expect(issues).toEqual([])
    expect(repositories).toEqual(both.content.repositories)
    expect(plansManifests).toEqual([alphaPlans.content, betaPlans.content])
  })

  it('leaves out one invalid plan and names its file and field', () => {
    const invalid = { ...createPlan({ repository: ALPHA, number: 2 }), type: 'party' }
    const { plansManifests, issues } = readManifests([
      both,
      plansFile(ALPHA, [createPlan({ repository: ALPHA }), invalid]),
      betaPlans,
    ])

    expect(plansManifests.map(({ plans }) => plans.length)).toEqual([1, 1])
    expect(issues).toEqual([
      {
        repository: ALPHA,
        message: expect.stringMatching(/^acme-alpha-plans\.json: plans\[1\]\.type must be one of/u),
      },
    ])
  })

  it('leaves out one invalid repository and keeps the others', () => {
    const { repositories, issues } = readManifests([
      repositoriesFile([createRepository(1, ALPHA, { htmlUrl: '' }), createRepository(2, BETA)]),
      betaPlans,
    ])

    expect(repositories?.map(({ fullName }) => fullName)).toEqual([BETA])
    expect(issues).toEqual([
      {
        repository: ALPHA,
        message: 'repositories.json: repositories[0].htmlUrl must be a valid http(s) URL',
      },
    ])
  })

  it('keeps the first of two entries with the same ID and names the position of the second', () => {
    const plans = [
      { broken: true },
      createPlan({ repository: ALPHA, id: 'same' }),
      createPlan({ repository: ALPHA, id: 'same', number: 2 }),
    ]
    const { plansManifests, issues } = readManifests([both, plansFile(ALPHA, plans), betaPlans])

    expect(plansManifests[0]?.plans).toEqual([plans[1]])
    expect(issues.at(-1)?.message).toBe('acme-alpha-plans.json: plans[2].id is used twice: same')
  })

  it('reports wrong counts, second files and unknown content', () => {
    const { repositories, plansManifests, issues } = readManifests([
      both,
      both,
      plansFile(ALPHA, [createPlan({ repository: ALPHA })], { totalPlans: 5 }),
      alphaPlans,
      { file: 'other.json', content: null },
    ])

    expect(repositories).toHaveLength(2)
    expect(plansManifests).toHaveLength(1)
    expect(issues.map(({ message }) => message)).toEqual([
      'repositories.json: is ignored, because another file lists the repositories',
      'acme-alpha-plans.json: totalPlans is 5, but there are 1',
      'acme-alpha-plans.json: is ignored, because another file has these plans',
      'other.json: has neither a list of repositories nor of plans',
    ])
  })

  it('says that the list of repositories is missing', () => {
    expect(readManifests([alphaPlans]).issues).toEqual([
      { repository: null, message: 'repositories.json: is missing' },
    ])
  })

  it('reads manifests of the previous pipeline version and treats new fields as unknown', () => {
    const oldPlan = {
      id: `${ALPHA}-001_shed`,
      repository: ALPHA,
      number: 0,
      title: 'Paint the shed',
      path: 'implementation-plans/001_shed.md',
      type: 'feature',
      scope: 'Garden',
      priority: 'low',
      implementationSteps: [{ completed: true, text: 'Buy paint' }],
    }
    const { plansManifests, issues } = readManifests([both, plansFile(ALPHA, [oldPlan]), betaPlans])

    expect(issues).toEqual([])
    expect(plansManifests[0]?.plans).toEqual([
      {
        ...createPlan({ completionPercentage: null }),
        ...oldPlan,
        implementationSteps: [
          { number: 1, name: 'Implementation', steps: [{ completed: true, text: 'Buy paint' }] },
        ],
      },
    ])
  })

  it('does not hide a gap in a current plan', () => {
    const plan = { ...createPlan({ repository: ALPHA }), currentState: undefined }
    const { plansManifests, issues } = readManifests([both, plansFile(ALPHA, [plan]), betaPlans])

    expect(plansManifests[0]?.plans).toEqual([])
    expect(issues[0]?.message).toContain('plans[0].currentState')
  })
})

describe('filling the stores', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('makes repositories and plans available', () => {
    fillStores([both, alphaPlans, betaPlans])

    expect(useRepositoriesStore().all.map(({ loadStatus }) => loadStatus)).toEqual([
      undefined,
      undefined,
    ])
    expect(usePlansStore().plansByRepository(BETA)).toEqual(betaPlans.content.plans)
    expect(usePlansStore().generatedAtByRepository).toEqual({ [ALPHA]: TIME, [BETA]: TIME })
    expect(console.warn).not.toHaveBeenCalled()
  })

  it('marks a repository without a file as failed and counts only plans that exist', () => {
    fillStores([
      repositoriesFile([
        createRepository(1, ALPHA, { planCount: 5 }),
        createRepository(2, BETA, { planCount: 5 }),
      ]),
      alphaPlans,
    ])

    expect(
      useRepositoriesStore().all.map(({ planCount, loadStatus }) => ({ planCount, loadStatus }))
    ).toEqual([
      { planCount: 1, loadStatus: undefined },
      { planCount: 0, loadStatus: 'failed' },
    ])
  })

  it('takes over what the pipeline reported', () => {
    const validation = { errors: ['Plans could not be loaded.'], warnings: [] }
    fillStores([both, alphaPlans, plansFile(BETA, [], { loadStatus: 'failed', validation })])

    expect(useRepositoriesStore().resolve(BETA)?.loadStatus).toBe('failed')
    expect(usePlansStore().validationByRepository).toEqual({ [BETA]: validation })
  })

  it('writes problems to the console', () => {
    fillStores([both, alphaPlans, betaPlans, { file: 'other.json', content: [] }])

    expect(console.warn).toHaveBeenCalledOnce()
    expect(usePlansStore().issues).toHaveLength(1)
  })

  it('accepts a site without repositories, but not one without a list of them', () => {
    expect(() => fillStores([repositoriesFile([])])).not.toThrow()
    expect(() => fillStores([])).toThrow(MissingDataError)
    expect(() => fillStores([alphaPlans])).toThrow(MissingDataError)
  })
})
