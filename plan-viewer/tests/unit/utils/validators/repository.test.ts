import { describe, expect, it } from 'vitest'

import { checkRepository } from '../../../../src/utils/validators/repository'

const validRepository = {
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
}

describe('repository validator', () => {
  it('accepts valid repository payload', () => {
    expect(checkRepository(validRepository)).toEqual([])
    expect(checkRepository({ ...validRepository, loadStatus: 'failed' })).toEqual([])
  })

  it('reports invalid fields', () => {
    expect(
      checkRepository({
        ...validRepository,
        id: 0,
        htmlUrl: 'github.com/JuniMods/ImplPlanViewer',
        topics: ['planning', 1],
        loadStatus: 'pending',
      })
    ).toEqual([
      { path: 'id', message: 'must be a positive integer' },
      { path: 'htmlUrl', message: 'must be a valid http(s) URL' },
      { path: 'topics[1]', message: 'must be a string' },
      { path: 'loadStatus', message: 'must be one of: failed' },
    ])
  })

  it('reports every required field that is missing', () => {
    expect(checkRepository({}).map((issue) => issue.path)).toEqual(Object.keys(validRepository))
    expect(checkRepository(null)).toEqual([{ path: '', message: 'must be an object' }])
  })
})
