import type { Repository } from '../../src/types'

export const createRepository = (
  id: number,
  fullName: string,
  overrides: Partial<Repository> = {}
): Repository => ({
  id,
  name: fullName.split('/')[1] ?? fullName,
  fullName,
  description: `${fullName} repository`,
  htmlUrl: `https://github.com/${fullName}`,
  defaultBranch: 'main',
  private: false,
  archived: false,
  disabled: false,
  topics: [],
  planCount: 1,
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
})
