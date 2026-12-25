import type { ChecklistItem, Phase, PlanMetadata, ProposedChange, ScopeArea } from '../../types'
import { PlanType, Priority, ScopeAreaChangeType, ScopeAreaSource } from '../../types/plan.ts'
import {
  flag,
  httpUrl,
  listOf,
  nonEmptyText,
  nonNegativeInteger,
  nullable,
  objectOf,
  oneOf,
  optional,
  percentage,
  positiveInteger,
  text,
  timestamp,
  withRules,
} from './checks.ts'

const checklistItem = objectOf<ChecklistItem>({ text, completed: nullable(flag) })

const FREE_TEXT_FIELDS = ['objective', 'objectiveExcerpt', 'currentState', 'notes'] as const

const planFields = objectOf<PlanMetadata>({
  id: nonEmptyText,
  repository: nonEmptyText,
  number: nonNegativeInteger,
  path: nonEmptyText,
  title: nonEmptyText,
  type: oneOf(Object.values(PlanType)),
  scope: nonEmptyText,
  priority: oneOf(Object.values(Priority)),
  completionPercentage: nullable(percentage),
  objective: text,
  objectiveExcerpt: text,
  currentState: text,
  proposedChanges: listOf(
    objectOf<ProposedChange>({
      heading: text,
      emoji: optional(text),
      what: text,
      why: text,
      how: text,
      details: optional(text),
    })
  ),
  implementationSteps: listOf(
    objectOf<Phase>({
      number: nonNegativeInteger,
      name: nonEmptyText,
      steps: listOf(checklistItem),
    })
  ),
  testingStrategy: text,
  rollout: text,
  successCriteria: listOf(checklistItem),
  notes: text,
  freeTextWithheld: optional(flag),
  scopeAreas: listOf(
    objectOf<ScopeArea>({
      name: nonEmptyText,
      source: oneOf(Object.values(ScopeAreaSource)),
      changeType: optional(oneOf(Object.values(ScopeAreaChangeType))),
      mentions: positiveInteger,
    })
  ),
  sourceUrl: optional(httpUrl),
  createdAt: optional(timestamp),
  updatedAt: optional(timestamp),
  validationIssues: listOf(text),
})

export const checkPlan = withRules(planFields, (plan) =>
  FREE_TEXT_FIELDS.filter((field) => plan.freeTextWithheld && plan[field] !== '').map((field) => ({
    path: field,
    message: 'must be empty, because the free text is withheld',
  }))
)
