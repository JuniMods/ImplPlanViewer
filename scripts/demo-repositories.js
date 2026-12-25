// Invented repositories and plans for local development. They show every state of the site: complete
// and incomplete plans, a file that cannot be read, a repository without plans and a failed one.
const createRepository = (id, name, description, updatedAt) => ({
  id,
  name,
  fullName: `example/${name}`,
  description,
  htmlUrl: `https://github.com/example/${name}`,
  defaultBranch: 'main',
  private: false,
  archived: false,
  disabled: false,
  topics: ['demo'],
  updatedAt,
})

const SHED = `# Implementation Plan: Paint the garden shed

> **Type:** \`feature\`
> **Scope:** shed, paint, tools
> **Priority:** \`high\`

---

## Problem / Objective
The shed is grey and hard to find in winter.

## Current State
Nobody has painted it since it was built.

## Proposed Changes
### 1. Shed
- **What:** Paint the walls red and the door white.
- **Why:** Red is easy to see from the house.
- **How:** Two coats with \`outdoor-paint\`:

  | Coat | Colour | Drying time |
  |------|--------|-------------|
  | 1    | red    | 12 hours    |
  | 2    | red    | 24 hours    |

### 2. Tools
- **What:** Clean the brushes after each coat.
- **Why:** They can be used again.
- **How:** \`\`\`sh
  brush --clean --all
  \`\`\`

## Implementation Steps
1. **Phase 1: Prepare**
   - [x] Buy paint
   - [x] Sand the walls
2. **Phase 2: Paint**
   - [x] First coat
   - [ ] Second coat

## Testing Strategy
Look at the shed from the kitchen window at dusk.

## Rollout
Start with the back wall.

## Success Criteria
- [ ] The shed is visible at dusk
- [x] The brushes are clean

## Notes
Needs three dry days.
`

const POND = `# Implementation Plan: Repair the pond pump

> **Type:** \`bug fix\`
> **Scope:** pond, electricity
> **Priority:** \`critical\`

## Problem / Objective
The pump stops after an hour.

## Current State
The filter is full of leaves.

## Proposed Changes
### 1. Pump
- **What:** Replace the filter.
- **Why:** The old one is torn.
- **How:** Switch the power off first.

## Implementation Steps
1. **Phase 1: Repair**
   - [ ] Order a filter
   - [ ] Replace it

## Testing Strategy
Let the pump run for a day.

## Rollout
Tell the neighbours about the noise.

## Success Criteria
- [ ] The pump runs for 24 hours
`

const COMPOST = `# Implementation Plan: Move the compost heap

> **Type:** \`party\`
> **Scope:** compost

## Implementation Steps
Ask the worms first.

1. Dig a hole
2. Move the heap
`

const SHELVES = `# Implementation Plan: Sort the spice shelves

> **Type:** \`chore\`
> **Scope:** shelves
> **Priority:** \`low\`

## Problem / Objective
Nobody finds the cumin.

## Current State
The jars stand in the order in which they were bought.

## Proposed Changes
### 1. Order
- **What:** Sort the jars by name.
- **Why:** Everybody knows the alphabet.
- **How:** Take all jars out once.

## Implementation Steps
1. **Phase 1: Sort**
   - [x] Empty the shelves
   - [x] Put the jars back

## Testing Strategy
Ask a guest for the cumin.

## Rollout
Immediately.

## Success Criteria
- [x] The cumin is found within ten seconds
`

const createFile = (repository, name, content, updatedAt) => ({
  name,
  path: `implementation-plans/${name}`,
  content,
  htmlUrl: `https://github.com/${repository}/blob/main/implementation-plans/${name}`,
  createdAt: '2026-01-10T09:00:00Z',
  updatedAt,
})

const DEMO_REPOSITORIES = [
  createRepository(1, 'garden', 'Everything outside', '2026-03-04T10:00:00Z'),
  createRepository(2, 'kitchen', 'Everything that smells good', '2026-03-03T10:00:00Z'),
  createRepository(3, 'attic', 'Nobody has made a plan yet', '2026-03-02T10:00:00Z'),
  createRepository(4, 'cellar', 'Its plans cannot be loaded', '2026-03-01T10:00:00Z'),
]

/** Has the form of a result of fetch-plans.js. */
const DEMO_RESULTS = {
  'example/garden': {
    files: [
      createFile('example/garden', '001_paint_the_shed.md', SHED, '2026-03-04T10:00:00Z'),
      createFile('example/garden', '002_repair_the_pump.md', POND, '2026-02-20T10:00:00Z'),
      createFile('example/garden', '003_move_the_compost.md', COMPOST, '2026-02-01T10:00:00Z'),
    ],
    validation: { errors: ['implementation-plans/004_fence.md: Binary file'], warnings: [] },
    metadata: { foundCount: 4 },
  },
  'example/kitchen': {
    files: [createFile('example/kitchen', '001_spices.md', SHELVES, '2026-03-03T10:00:00Z')],
  },
  'example/attic': {
    files: [],
    validation: { errors: [], warnings: ['implementation-plans: No plan files found'] },
  },
}

const fetchDemoPlans = async ({ fullName }) => {
  const result = DEMO_RESULTS[fullName]
  if (!result) {
    throw new Error('This demo repository always fails')
  }
  return { repository: fullName, ...result }
}

module.exports = {
  DEMO_REPOSITORIES,
  fetchDemoPlans,
}
