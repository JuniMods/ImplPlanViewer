import { isHttpUrl } from '../formatters/urls.ts'

export interface ValidationIssue {
  /** Position in the checked value, e.g. `plans[2].title`. */
  path: string
  message: string
}

/** Checks a value of the type `T`. The type only exists for the compiler. */
export interface Check<T> {
  (value: unknown, path?: string): ValidationIssue[]
  readonly type?: T
}

const createCheck =
  <T>(message: string, matches: (value: unknown) => boolean): Check<T> =>
  (value, path = '') =>
    matches(value) ? [] : [{ path, message }]

const TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/u

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const text = createCheck<string>('must be a string', (value) => typeof value === 'string')

export const nonEmptyText = createCheck<string>(
  'must be a non-empty string',
  (value) => typeof value === 'string' && value.trim().length > 0
)

export const flag = createCheck<boolean>('must be boolean', (value) => typeof value === 'boolean')

export const nonNegativeInteger = createCheck<number>(
  'must be a non-negative integer',
  (value) => Number.isSafeInteger(value) && Number(value) >= 0
)

export const positiveInteger = createCheck<number>(
  'must be a positive integer',
  (value) => Number.isSafeInteger(value) && Number(value) > 0
)

export const percentage = createCheck<number>(
  'must be a number from 0 to 100',
  (value) => typeof value === 'number' && value >= 0 && value <= 100
)

export const httpUrl = createCheck<string>('must be a valid http(s) URL', isHttpUrl)

export const timestamp = createCheck<string>(
  'must be an ISO 8601 timestamp',
  (value) =>
    typeof value === 'string' &&
    TIMESTAMP_PATTERN.test(value) &&
    !Number.isNaN(new Date(value).getTime())
)

export const oneOf = <T extends string>(values: readonly T[]): Check<T> =>
  createCheck<T>(`must be one of: ${values.join(', ')}`, (value) =>
    values.some((entry) => entry === value)
  )

export const optional =
  <T>(check: Check<T>): Check<T | undefined> =>
  (value, path) =>
    value === undefined ? [] : check(value, path)

export const nullable =
  <T>(check: Check<T>): Check<T | null> =>
  (value, path) =>
    value === null ? [] : check(value, path)

export const listOf =
  <T>(check: Check<T>): Check<T[]> =>
  (value, path = '') =>
    Array.isArray(value)
      ? value.flatMap((entry, index) => check(entry, `${path}[${index}]`))
      : [{ path, message: 'must be an array' }]

/** Needs a check for every field of `T`, so a type cannot get a field that nobody checks. */
export const objectOf =
  <T extends object>(fields: { [Key in keyof T]-?: Check<T[Key]> }): Check<T> =>
  (value, path = '') =>
    isObject(value)
      ? (Object.keys(fields) as (keyof T & string)[]).flatMap((key) =>
          fields[key](value[key], path ? `${path}.${key}` : key)
        )
      : [{ path, message: 'must be an object' }]

/** Adds rules that compare several fields. They only run on values that are valid by themselves. */
export const withRules =
  <T>(check: Check<T>, findIssues: (value: T) => ValidationIssue[]): Check<T> =>
  (value, path) => {
    const issues = check(value, path)
    return issues.length > 0
      ? issues
      : findIssues(value as T).map((issue) => ({
          ...issue,
          path: path ? `${path}.${issue.path}` : issue.path,
        }))
  }

export const isValid = <T>(check: Check<T>, value: unknown): value is T => check(value).length === 0

export const formatIssue = ({ path, message }: ValidationIssue): string =>
  `${path} ${message}`.trim()

export function assertValid<T>(check: Check<T>, value: unknown, name: string): asserts value is T {
  const issues = check(value)
  if (issues.length > 0) {
    throw new TypeError(`Invalid ${name}: ${issues.map(formatIssue).join('; ')}`)
  }
}
