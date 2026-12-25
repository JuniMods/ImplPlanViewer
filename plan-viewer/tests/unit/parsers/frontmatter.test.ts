import { describe, expect, it } from 'vitest'

import { PlanType, Priority } from '../../../src/types'
import { parseFrontmatter } from '../../../src/utils/parsers/frontmatter'

const ALL_ISSUES = [
  'Invalid or missing Type frontmatter',
  'Missing Scope frontmatter',
  'Invalid or missing Priority frontmatter',
]

describe('parseFrontmatter', () => {
  it('extracts type scope and priority from blockquote frontmatter', () => {
    const result = parseFrontmatter(`
# Implementation Plan: Demo

> **Type:** \`bug fix\`
> **Scope:** Authentication module
> **Priority:** \`high\`
`)

    expect(result).toEqual({
      type: PlanType.BUG_FIX,
      scope: 'Authentication module',
      priority: Priority.HIGH,
      issues: [],
    })
  })

  it('does not make up missing or invalid fields, but reports them', () => {
    const unknown = { type: PlanType.UNKNOWN, scope: null, priority: Priority.UNKNOWN }

    expect(parseFrontmatter('# Demo')).toEqual({ ...unknown, issues: ALL_ISSUES })
    expect(
      parseFrontmatter('> **Type:** `feature` | `chore`\n> **Scope:**\n> **Priority:** `soon`')
    ).toEqual({ ...unknown, issues: ALL_ISSUES })
    expect(parseFrontmatter('> **Type:** unknown\n> **Scope:**\n> **Priority:** Unknown')).toEqual({
      ...unknown,
      issues: ALL_ISSUES,
    })
  })

  it.each(['Bugfix', 'bug-fix', '`BUG FIX`', '" bug  fix "'])('understands the type %s', (type) => {
    expect(parseFrontmatter(`> **Type**: ${type}`).type).toBe(PlanType.BUG_FIX)
  })

  it.each([
    ['`shed/roof`', 'shed/roof'],
    ['`Roof` upload path', '`Roof` upload path'],
    ['`Roof` and `Door`', '`Roof` and `Door`'],
    ['"Garden"', 'Garden'],
    ['``shed `roof` ``', 'shed `roof`'],
    ['`', '`'],
    ['``', null],
  ])('removes quotes only around the whole value: %s', (scope, expected) => {
    expect(parseFrontmatter(`> **Scope:** ${scope}`).scope).toBe(expected)
  })

  it('uses the first value if a field appears twice', () => {
    expect(parseFrontmatter('> **Scope:** Shed\n> **Scope:** Pond').scope).toBe('Shed')
  })

  it('reads only the block above the first section', () => {
    expect(parseFrontmatter('## Notes\n> **Scope:** Quoted example').scope).toBeNull()
    expect(parseFrontmatter('```\n> **Scope:** Example\n```\n> **Scope:** Real').scope).toBe('Real')
  })
})
