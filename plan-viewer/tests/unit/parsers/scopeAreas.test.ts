import { describe, expect, it } from 'vitest'

import type { ProposedChange } from '../../../src/types'
import {
  findScopeAreaChange,
  parseScopeAreas,
  splitScope,
} from '../../../src/utils/parsers/scopeAreas'

const createChange = (heading: string, what = '', how = ''): ProposedChange => ({
  heading,
  what,
  why: '',
  how,
})

const getChangeType = (change: ProposedChange) => parseScopeAreas('', null, [change])[0]?.changeType

describe('splitScope', () => {
  it.each([
    ['client, server; ci', ['client', 'server', 'ci']],
    ['Shed (roof, door), Garden', ['Shed (roof, door)', 'Garden']],
    ['`a,b` parser, **docs**', ['a,b parser', 'docs']],
    ['Paint and brushes', ['Paint and brushes']],
    ['Shed (roof, door', ['Shed (roof, door']],
    ['a, , a', ['a']],
  ])('%s', (scope, expected) => {
    expect(splitScope(scope)).toEqual(expected)
  })
})

describe('parseScopeAreas', () => {
  it('merges scope and headings and counts how often the plan names an area', () => {
    const content = `
> **Scope:** Shed (roof, door), \`Garden\`

### 1. shed
The shed is next to the
garden. Watershed is another word.
### 2. Fence
`

    expect(
      parseScopeAreas(content, 'Shed (roof, door), `Garden`', [
        createChange('shed', 'Paint and add a lamp'),
        createChange('Fence'),
      ])
    ).toEqual([
      { name: 'Shed', source: 'frontmatter', changeType: 'add', mentions: 3 },
      { name: 'Garden', source: 'frontmatter', mentions: 2 },
      { name: 'Fence', source: 'heading', mentions: 1 },
    ])
  })

  it('counts names with special characters, line breaks and any length', () => {
    const longName = 'long name '.repeat(5000).trim()
    const text = `C++ (new)\nc++, xC++\nBig\n  shed ${longName}`

    expect(parseScopeAreas(text, `C++, big shed, ${longName}`, []).map((a) => a.mentions)).toEqual([
      2, 1, 1,
    ])
  })

  it('takes the first verb as the kind of change', () => {
    expect(getChangeType(createChange('Button', 'Add delete button'))).toBe('add')
    expect(getChangeType(createChange('Button', 'Remove the add button'))).toBe('remove')
    expect(getChangeType(createChange('Extend shed', 'Two metres'))).toBe('modify')
    expect(getChangeType(createChange('Shed', 'Red paint', 'Replace the old paint'))).toBe('modify')
  })

  it('does not guess the kind of change', () => {
    expect(getChangeType(createChange('Shed', '`Shed.Delete` stays as it is'))).toBeUndefined()
  })

  it('has no areas without scope and headings', () => {
    expect(parseScopeAreas('text', null, [createChange('')])).toEqual([])
  })
})

describe('findScopeAreaChange', () => {
  it('finds the change of every area that the parser took from a heading', () => {
    const changes = [
      createChange('`Shed` (roof, door)'),
      createChange('Fence'),
      createChange('**fence**'),
      createChange(''),
    ]
    const areas = parseScopeAreas('', 'garden, shed, fence (north)', changes)

    expect(areas.map((area) => [area.name, findScopeAreaChange(area, changes)])).toEqual([
      ['garden', -1],
      ['shed', 0],
      ['fence', 1],
    ])
  })

  it('finds the change that decided the kind of change if several are about the area', () => {
    const changes = [
      createChange('Shed (door)', 'Red paint'),
      createChange('Shed (lamp)', 'Remove the lamp'),
      createChange('Shed (roof)', 'Add a roof'),
      createChange('Fence (north)', 'Green paint'),
      createChange('Fence (south)', 'Blue paint'),
    ]
    const areas = parseScopeAreas('', null, changes)

    expect(
      areas.map((area) => [area.name, area.changeType, findScopeAreaChange(area, changes)])
    ).toEqual([
      ['Shed', 'remove', 1],
      ['Fence', undefined, 3],
    ])
  })

  it('still finds a change if the kind of change does not fit any of them', () => {
    const area = { name: 'Shed', source: 'heading', changeType: 'add', mentions: 1 } as const

    expect(findScopeAreaChange(area, [createChange('Fence'), createChange('Shed')])).toBe(1)
  })
})
