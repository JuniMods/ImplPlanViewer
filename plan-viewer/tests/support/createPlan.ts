import type { PlanMetadata } from '../../src/types'

/** A valid plan without optional content. The name is unique per repository. */
export const createPlan = ({
  repository = 'JuniMods/Alpha',
  number = 1,
  ...overrides
}: Partial<PlanMetadata> = {}): PlanMetadata => ({
  id: `${repository}-${number}-plan`,
  repository,
  number,
  path: `implementation-plans/${number}-plan.md`,
  title: `Plan ${number}`,
  type: 'feature',
  scope: 'general',
  priority: 'medium',
  completionPercentage: null,
  objective: '',
  objectiveExcerpt: '',
  currentState: '',
  proposedChanges: [],
  implementationSteps: [],
  testingStrategy: '',
  rollout: '',
  successCriteria: [],
  notes: '',
  scopeAreas: [],
  validationIssues: [],
  ...overrides,
})
