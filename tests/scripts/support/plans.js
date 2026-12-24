const { parsePlans } = require('../../../scripts/parse-plans.js')

// All sections, so the parser has nothing to report. Repositories write their plans like this.
const PLAN_CONTENT = `# Implementation Plan: Paint the shed

> **Type:** \`chore\`
> **Scope:** Garden, Shed (roof, door)
> **Priority:** \`high\`

---

## Problem / Objective
The shed is grey.

---

## Current State
Nobody has painted it.

---

## Proposed Changes

### 1. Shed 🎨
- **What:** Replace the grey paint
- **Why:** Red is easier to find
- **How:** Use a brush

---

## Implementation Steps

1. **Phase 1: Prepare**
   - [x] Buy paint
   - [ ] Clean the wall

2. **Phase 2: Paint**
   - [ ] Paint the wall

---

## Testing Strategy
- Look at it.

---

## Rollout
- Invite the neighbours.

---

## Success Criteria
- [x] Paint is there
- [ ] Shed is red

---

## Notes
- Needs a dry day.
`

const createFile = (name, overrides = {}) => ({
  name,
  path: `implementation-plans/${name}`,
  content: PLAN_CONTENT,
  ...overrides,
})

// A plan as parse-plans.js writes it.
const createPlan = (repository, number = 1, overrides = {}) => ({
  ...parsePlans({ repository, files: [createFile(`${number}_plan.md`)] }).plans[0],
  ...overrides,
})

// One sentence from every section that is only published on request.
const FREE_TEXTS = ['The shed is grey.', 'Nobody has painted it.', 'Needs a dry day.']

module.exports = { FREE_TEXTS, PLAN_CONTENT, createFile, createPlan }
