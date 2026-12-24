import type { PlanMetadata } from '../types'

/** Fields that version 1 did not have. Their real values are unknown. */
const FIELDS_SINCE_VERSION_2 = {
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
} satisfies Partial<PlanMetadata>

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isPhase = (value: unknown): boolean => isObject(value) && 'steps' in value

const upgradePlan = (plan: unknown): unknown => {
  if (!isObject(plan)) {
    return plan
  }

  // Version 1 had a plain list of steps instead of phases.
  const { implementationSteps: steps } = plan
  return {
    ...FIELDS_SINCE_VERSION_2,
    ...plan,
    ...(Array.isArray(steps) && steps.length > 0 && !steps.some(isPhase)
      ? { implementationSteps: [{ number: 1, name: 'Implementation', steps }] }
      : {}),
  }
}

/** Fills what an older manifest lacks. Everything that is present stays as it is. */
export const upgradeRepoPlansManifest = (manifest: unknown): unknown =>
  isObject(manifest) && Array.isArray(manifest.plans)
    ? { ...manifest, plans: manifest.plans.map(upgradePlan) }
    : manifest
