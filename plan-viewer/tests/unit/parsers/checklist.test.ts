import { describe, expect, it } from 'vitest'

import {
  parseChecklist,
  parsePhases,
  summarizeChecklist,
} from '../../../src/utils/parsers/checklist'

const toShortForm = (content: string) =>
  parsePhases(content).map(({ number, name, steps }) => [
    number,
    name,
    steps.map(
      (step) => `${step.completed === null ? '?' : step.completed ? 'x' : 'o'} ${step.text}`
    ),
  ])

describe('parseChecklist', () => {
  it('reads all supported markers', () => {
    expect(
      parseChecklist(`
- [x] Dash
* [X] Star
- [] Empty
1. [x] Number
- [maybe] Unexpected marker
      `)
    ).toEqual([
      { text: 'Dash', completed: true },
      { text: 'Star', completed: true },
      { text: 'Empty', completed: false },
      { text: 'Number', completed: true },
      { text: 'Unexpected marker', completed: false },
    ])
  })

  it('has no status for items without a checkbox and ignores other text', () => {
    expect(
      parseChecklist(`
Intro
[x] Not a list item
- Plain point
- [Link](https://example.com) to a page

---
</content>
`)
    ).toEqual([
      { text: 'Plain point', completed: null },
      { text: '[Link](https://example.com) to a page', completed: null },
    ])
  })

  it('keeps wrapped lines and nested points of an item', () => {
    expect(
      parseChecklist(`
- [ ] First line
  second line
lazy line
  - nested point
- [x] Parent
  - [ ] Nested checkbox
</content>
`)
    ).toEqual([
      { text: 'First line second line lazy line\n- nested point', completed: false },
      { text: 'Parent', completed: true },
      { text: 'Nested checkbox', completed: false },
    ])
  })

  it('keeps code blocks of an item apart from the text around them', () => {
    expect(
      parseChecklist('- [ ] Run\n  ```bash\n  mow --fast\n  ```\n  and wait\n  a day')
    ).toEqual([{ text: 'Run\n```bash\nmow --fast\n```\nand wait a day', completed: false }])
  })

  it('ignores checkboxes in code blocks', () => {
    expect(parseChecklist('```\n- [x] Example\n```\n- [ ] Real')).toEqual([
      { text: 'Real', completed: false },
    ])
  })
})

describe('parsePhases', () => {
  it('reads the format of the template', () => {
    expect(
      toShortForm(`
1. **Phase 1: Prepare**
   - [x] Buy paint
   - [ ] Clean wall

2. **Phase 2: Paint**
   - [ ] Paint wall
`)
    ).toEqual([
      [1, 'Prepare', ['x Buy paint', 'o Clean wall']],
      [2, 'Paint', ['o Paint wall']],
    ])
  })

  it.each([
    ['numbered names', '1. **Prepare**\n   - [ ] a\n2. Paint `wall`:\n   - [ ] b'],
    ['headings', '### Phase 1: Prepare\n- [ ] a\n\n### 2. Paint wall\n1. [ ] b'],
    ['bold lines', '**Phase 1: Prepare**\n- [ ] a\n\n**Paint wall**\n- [ ] b'],
    ['plain lines', 'Phase 1: Prepare\n\n- [ ] a\n\nPhase 2 - Paint wall\n\n- [ ] b'],
    ['steps without indentation', '1. **Prepare**\n- [ ] a\n\n2. **Paint wall**\n- [ ] b'],
    ['Windows line endings', '1. **Prepare**\r\n   - [ ] a\r\n2. **Paint wall**\r\n   - [ ] b'],
  ])('understands phases as %s', (_name, content) => {
    expect(toShortForm(content)).toEqual([
      [1, 'Prepare', ['o a']],
      [2, 'Paint wall', ['o b']],
    ])
  })

  it.each([
    ['nested steps', '1. [ ] **Phase 1: Prepare**\n   - [x] a\n2. [x] **Paint**\n   - [ ] b'],
    ['steps without indentation', '1. [ ] Phase 1: Prepare\n- [x] a\n2. [x] **Paint**\n- [ ] b'],
  ])('understands phases with a checkbox of their own and %s', (_name, content) => {
    expect(toShortForm(content)).toEqual([
      [1, 'Prepare', ['x a']],
      [2, 'Paint', ['o b']],
    ])
  })

  it('does not take a step with details or smaller steps for a phase', () => {
    expect(toShortForm('- [x] **Buy paint**\n  - red\n- [ ] Paint\n  - [ ] wall')).toEqual([
      [1, 'Implementation', ['x **Buy paint**\n- red', 'o Paint', 'o wall']],
    ])
  })

  it.each([
    ['### 1.1 Storage', 1, '1.1 Storage'],
    ['### Phase 1.1: Storage', 1, 'Phase 1.1: Storage'],
    ['### Phase 2-3: Storage', 1, 'Phase 2-3: Storage'],
    ['### Phase 2 - 3 rooms', 2, '3 rooms'],
    ['### Phase 99999999999999999999: Storage', 1, 'Phase 99999999999999999999: Storage'],
  ])('keeps numbers that belong to the name of %s', (heading, number, name) => {
    expect(toShortForm(`${heading}\n- [ ] a`)).toEqual([[number, name, ['o a']]])
  })

  it('uses one phase for a flat list', () => {
    expect(toShortForm('- [x] a\n- [ ] b')).toEqual([[1, 'Implementation', ['x a', 'o b']]])
    expect(toShortForm('1. [x] a\n2. [ ] b')).toEqual([[1, 'Implementation', ['x a', 'o b']]])
  })

  it('keeps steps without a checkbox, their status is unknown', () => {
    expect(toShortForm('1. **Buy** paint\n2. Paint wall')).toEqual([
      [1, 'Implementation', ['? **Buy** paint', '? Paint wall']],
    ])
    expect(toShortForm('1. **Prepare**\n   - Buy paint\n2. Clean up')).toEqual([
      [1, 'Prepare', ['? Buy paint']],
      [2, 'Phase 2', ['? Clean up']],
    ])
  })

  it('keeps gaps in the numbers and leaves out phases without steps', () => {
    expect(
      toShortForm('### Phase 3: Roof\n- [ ] a\n### Phase 5: Door\n### Later\n- [ ] b')
    ).toEqual([
      [3, 'Roof', ['o a']],
      [6, 'Later', ['o b']],
    ])
    expect(parsePhases('Nothing planned yet.')).toEqual([])
  })
})

describe('summarizeChecklist', () => {
  const createItems = (...states: (boolean | null)[]) =>
    states.map((completed) => ({ text: 'a', completed }))

  it('counts only items with a checkbox', () => {
    expect(summarizeChecklist(createItems(true, false, null))).toEqual({
      total: 2,
      completed: 1,
      percentage: 50,
    })
  })

  it('has no percentage without any checkbox', () => {
    expect(summarizeChecklist([]).percentage).toBeNull()
    expect(summarizeChecklist(createItems(null)).percentage).toBeNull()
    expect(summarizeChecklist(createItems(false)).percentage).toBe(0)
  })

  it('reaches 100 only if nothing is left', () => {
    const almostDone = createItems(...Array<boolean>(299).fill(true), false)
    expect(summarizeChecklist(almostDone).percentage).toBe(99)
    expect(summarizeChecklist(createItems(true)).percentage).toBe(100)
  })
})
