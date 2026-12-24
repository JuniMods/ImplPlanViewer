import { describe, expect, it } from 'vitest'

import {
  assertValidRepoPlansManifest,
  assertValidRepositoriesManifest,
  isValidRepoPlansManifest,
  isValidRepositoriesManifest,
  checkRepoPlansManifest,
  checkRepositoriesManifest,
} from '../../../../src/utils/validators/manifest'
import { createPlan } from '../../../support/createPlan'

describe('manifest validator', () => {
  it('accepts valid repositories manifest', () => {
    const manifest = {
      version: '1.0.0',
      generatedAt: '2026-01-01T00:00:00.000Z',
      totalRepositories: 1,
      repositories: [
        {
          id: 1,
          name: 'ImplPlanViewer',
          fullName: 'JuniMods/ImplPlanViewer',
          description: null,
          htmlUrl: 'https://github.com/JuniMods/ImplPlanViewer',
          defaultBranch: 'main',
          private: false,
          archived: false,
          disabled: false,
          topics: ['planning'],
          planCount: 3,
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    }

    const result = checkRepositoriesManifest(manifest)

    expect(result).toEqual([])
    expect(isValidRepositoriesManifest(manifest)).toBe(true)
  })

  it('reports invalid repositories manifest fields', () => {
    const result = checkRepositoriesManifest({
      version: ' ',
      generatedAt: 10,
      totalRepositories: -1,
      repositories: 'none',
    })

    expect(result).toEqual([
      { path: 'version', message: 'must be a non-empty string' },
      { path: 'generatedAt', message: 'must be an ISO 8601 timestamp' },
      { path: 'totalRepositories', message: 'must be a non-negative integer' },
      { path: 'repositories', message: 'must be an array' },
    ])
  })

  it('rejects repositories manifest when repository IDs are duplicated', () => {
    const result = checkRepositoriesManifest({
      version: '1.0.0',
      generatedAt: '2026-01-01T00:00:00.000Z',
      totalRepositories: 2,
      repositories: [
        {
          id: 1,
          name: 'ImplPlanViewer',
          fullName: 'JuniMods/ImplPlanViewer',
          description: null,
          htmlUrl: 'https://github.com/JuniMods/ImplPlanViewer',
          defaultBranch: 'main',
          private: false,
          archived: false,
          disabled: false,
          topics: ['planning'],
          planCount: 3,
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 1,
          name: 'AnotherRepo',
          fullName: 'JuniMods/AnotherRepo',
          description: null,
          htmlUrl: 'https://github.com/JuniMods/AnotherRepo',
          defaultBranch: 'main',
          private: false,
          archived: false,
          disabled: false,
          topics: ['planning'],
          planCount: 1,
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    })

    expect(result).toEqual([{ path: 'repositories[1].id', message: 'is used twice: 1' }])
  })

  it('throws in assert mode when repositories manifest is invalid', () => {
    expect(() => assertValidRepositoriesManifest(null)).toThrow(
      'Invalid repositories manifest: must be an object'
    )
  })

  it('accepts valid repository plans manifest', () => {
    const manifest = {
      repository: 'JuniMods/ImplPlanViewer',
      generatedAt: '2026-01-01T00:00:00.000Z',
      totalPlans: 1,
      plans: [createPlan()],
    }

    const result = checkRepoPlansManifest(manifest)

    expect(result).toEqual([])
    expect(isValidRepoPlansManifest(manifest)).toBe(true)
  })

  // The pipeline adds these fields if a repository failed or a plan has gaps.
  it('accepts load status and validation messages in both manifests', () => {
    const repository = {
      id: 1,
      name: 'Broken',
      fullName: 'JuniMods/Broken',
      description: null,
      htmlUrl: 'https://github.com/JuniMods/Broken',
      defaultBranch: 'main',
      private: false,
      archived: false,
      disabled: false,
      topics: [],
      planCount: 0,
      updatedAt: '2026-01-01T00:00:00.000Z',
      loadStatus: 'failed',
    }

    expect(
      isValidRepositoriesManifest({
        version: '1.0.0',
        generatedAt: '2026-01-01T00:00:00.000Z',
        totalRepositories: 1,
        repositories: [repository],
      })
    ).toBe(true)
    expect(
      isValidRepoPlansManifest({
        repository: 'JuniMods/Broken',
        generatedAt: '2026-01-01T00:00:00.000Z',
        loadStatus: 'failed',
        validation: { errors: ['Plans could not be loaded.'], warnings: [] },
        totalPlans: 0,
        plans: [],
      })
    ).toBe(true)
  })

  it('reports invalid repository plans manifest fields', () => {
    const result = checkRepoPlansManifest({
      repository: '',
      generatedAt: null,
      totalPlans: 1.2,
      plans: [createPlan(), { ...createPlan({ number: 2 }), title: '' }],
    })

    expect(result).toEqual([
      { path: 'repository', message: 'must be a non-empty string' },
      { path: 'generatedAt', message: 'must be an ISO 8601 timestamp' },
      { path: 'totalPlans', message: 'must be a non-negative integer' },
      { path: 'plans[1].title', message: 'must be a non-empty string' },
    ])
  })

  it('rejects plans with the same ID', () => {
    const result = checkRepoPlansManifest({
      repository: 'JuniMods/Alpha',
      generatedAt: '2026-01-01T00:00:00.000Z',
      totalPlans: 2,
      plans: [createPlan({ id: 'same' }), createPlan({ id: 'same', number: 2 })],
    })

    expect(result).toEqual([{ path: 'plans[1].id', message: 'is used twice: same' }])
  })

  it('throws in assert mode when repository plans manifest is invalid', () => {
    expect(() => assertValidRepoPlansManifest(undefined)).toThrow(
      'Invalid repository plans manifest: must be an object'
    )
  })

  it('reports total mismatch errors for manifest counts', () => {
    const repositoriesMismatch = checkRepositoriesManifest({
      version: '1.0.0',
      generatedAt: '2026-01-01T00:00:00.000Z',
      totalRepositories: 2,
      repositories: [
        {
          id: 10,
          name: 'ImplPlanViewer',
          fullName: 'JuniMods/ImplPlanViewer',
          description: null,
          htmlUrl: 'https://github.com/JuniMods/ImplPlanViewer',
          defaultBranch: 'main',
          private: false,
          archived: false,
          disabled: false,
          topics: [],
          planCount: 1,
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    })

    expect(repositoriesMismatch).toEqual([
      { path: 'totalRepositories', message: 'is 2, but there are 1' },
    ])

    const plansMismatch = checkRepoPlansManifest({
      repository: 'JuniMods/ImplPlanViewer',
      generatedAt: '2026-01-01T00:00:00.000Z',
      totalPlans: 2,
      plans: [createPlan()],
    })

    expect(plansMismatch).toEqual([{ path: 'totalPlans', message: 'is 2, but there are 1' }])
  })
})
