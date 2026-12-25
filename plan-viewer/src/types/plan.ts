/** `unknown` stands for a missing or invalid value, so the app does not show a made-up one. */
export const PlanType = {
  FEATURE: 'feature',
  ENHANCEMENT: 'enhancement',
  BUG_FIX: 'bug fix',
  REFACTOR: 'refactor',
  CHORE: 'chore',
  UNKNOWN: 'unknown',
} as const

export type PlanType = (typeof PlanType)[keyof typeof PlanType]

export const Priority = {
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
  UNKNOWN: 'unknown',
} as const

export type Priority = (typeof Priority)[keyof typeof Priority]

export interface ProposedChange {
  /** Empty if the plan describes its changes without headings. */
  heading: string
  emoji?: string
  what: string
  why: string
  how: string
  /** Text that is not marked as What, Why or How. */
  details?: string
}

export interface ChecklistItem {
  text: string
  /** `null` if the plan lists the item without a checkbox, so its status is unknown. */
  completed: boolean | null
}

export interface Phase {
  number: number
  name: string
  steps: ChecklistItem[]
}

export const ScopeAreaSource = {
  FRONTMATTER: 'frontmatter',
  HEADING: 'heading',
} as const

export type ScopeAreaSource = (typeof ScopeAreaSource)[keyof typeof ScopeAreaSource]

export const ScopeAreaChangeType = {
  ADD: 'add',
  MODIFY: 'modify',
  REMOVE: 'remove',
} as const

export type ScopeAreaChangeType = (typeof ScopeAreaChangeType)[keyof typeof ScopeAreaChangeType]

export interface ScopeArea {
  name: string
  source: ScopeAreaSource
  changeType?: ScopeAreaChangeType
  mentions: number
}

/**
 * A plan as the pipeline writes it and the app reads it. `utils/validators/plan.ts` checks every
 * field. Sections are Markdown and empty if the plan does not have them.
 */
export interface PlanMetadata {
  /** `<repository>-<file name without .md>` */
  id: string
  /** Full name, e.g. `owner/repo`. */
  repository: string
  /** Number at the start of the file name, 0 if there is none. */
  number: number
  path: string
  title: string
  type: PlanType
  scope: string
  priority: Priority
  /**
   * Share of done checkboxes in steps and criteria. `null` means unknown: there is no checkbox, or
   * some of them are missing because they follow a heading for free text.
   */
  completionPercentage: number | null
  objective: string
  /** Beginning of the objective as plain text. */
  objectiveExcerpt: string
  currentState: string
  proposedChanges: ProposedChange[]
  implementationSteps: Phase[]
  testingStrategy: string
  rollout: string
  successCriteria: ChecklistItem[]
  notes: string
  /**
   * `true` if the pipeline left out the free text on purpose: objective, current state and notes.
   * These fields are empty then, which does not mean that the plan lacks them.
   */
  freeTextWithheld?: boolean
  scopeAreas: ScopeArea[]
  sourceUrl?: string
  /** First and last commit of the file. Missing if GitHub did not provide them. */
  createdAt?: string
  updatedAt?: string
  /** What the parser could not read. The app shows it, so it says nothing about withheld text. */
  validationIssues: string[]
}

const planTypeValues: string[] = Object.values(PlanType)
const priorityValues: string[] = Object.values(Priority)
const scopeAreaChangeTypeValues: string[] = Object.values(ScopeAreaChangeType)

export const isPlanType = (value: unknown): value is PlanType =>
  typeof value === 'string' && planTypeValues.includes(value)

export const isPriority = (value: unknown): value is Priority =>
  typeof value === 'string' && priorityValues.includes(value)

export const isScopeAreaChangeType = (value: unknown): value is ScopeAreaChangeType =>
  typeof value === 'string' && scopeAreaChangeTypeValues.includes(value)
