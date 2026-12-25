# Implementation Plan Template

Use this file as the canonical template for source repositories.

Recommended usage in each source repo:

1. Copy this file to `implementation-plans/TEMPLATE.md`.
2. Create real plan files next to it. The file name starts with the plan number, for example `001_add_authentication.md` or `1-implementation-plan-add-authentication.md`.
3. Keep `TEMPLATE.md` as a reference only.

> `implementation-plans/TEMPLATE.md` is intentionally ignored by this viewer's fetch/parse pipeline.

---

# Implementation Plan: [Short Title]

> **Type:** `feature` | `enhancement` | `bug fix` | `refactor` | `chore`
> **Scope:** [short area names used in all plans, comma-separated, e.g. client, server, ci]
> **Priority:** `critical` | `high` | `medium` | `low`

---

## Problem / Objective

_One paragraph. For a bug: what breaks, when, and what the user/system experiences. For a feature/enhancement: what gap is being closed or what outcome is targeted. Be specific — avoid "improve X" without saying how._

---

## Current State

_Describe what exists today that is relevant to this plan. What works, what doesn't, what constraints exist. Skip this section for net-new features with no prior art._

---

## Proposed Changes

### 1. [Change Area Name] [optional emoji]

- **What:** Describe the change
- **Why:** Reason this change is needed
- **How:** Brief technical approach

### 2. [Change Area Name]

- **What:**
- **Why:**
- **How:**

_(Add more sections as needed. Group logically, not by file.)_

---

## Implementation Steps

1. **Phase 1: [Name]**
   - [ ] Step A
   - [ ] Step B

2. **Phase 2: [Name]**
   - [ ] Step C
   - [ ] Step D

<!-- Phases are optional for small plans — a flat checklist is fine. -->

---

## Testing Strategy

- How will correctness be verified?
- Edge cases to cover
- Manual checks required before merging
- Any intentional failure scenarios to test

---

## Rollout

- Deployment approach (single commit, feature flag, staged rollout, etc.)
- Any order-of-operations dependencies
- Anything to monitor after deployment

---

## Success Criteria

- [ ] Criterion 1 (observable, specific)
- [ ] Criterion 2
- [ ] All existing functionality preserved

---

## Notes

_Optional. Tradeoffs considered, rejected alternatives, follow-up ideas, links to related issues or PRs._
