# Implementation Plan Viewer - Detailed Specification

This document provides in-depth specifications for each component of the Implementation Plan Viewer application. It bridges the gap between high-level design (IDEA.md) and concrete implementation.

> **Status, December 2026:** The viewer is built and in use. This specification was the plan for it. Where it contradicted the code or a decision, it was corrected or shortened to a reference; smaller details can still differ.
> The [README](../README.md) (use and operation), [DESIGN.md](../DESIGN.md) (look), [docs/](../docs/deployment.md) (pipeline, components) and the code take precedence. Product decisions are in [chapter 15](#15-decisions).

---

## Table of Contents

1. [Project Structure](#1-project-structure)
2. [Data Layer Architecture](#2-data-layer-architecture)
3. [GitHub Actions Pipeline](#3-github-actions-pipeline)
4. [Frontend Application Architecture](#4-frontend-application-architecture)
5. [Component Specifications](#5-component-specifications)
6. [State Management](#6-state-management)
7. [Routing & Navigation](#7-routing--navigation)
8. [Markdown Processing](#8-markdown-processing)
9. [Scope Impact Map](#9-scope-impact-map)
10. [Theming System](#10-theming-system)
11. [Testing Strategy](#11-testing-strategy)
12. [Build & Deployment](#12-build--deployment)
13. [Error Handling & Edge Cases](#13-error-handling--edge-cases)
14. [Future Enhancements](#14-future-enhancements-out-of-scope-for-mvp)
15. [Decisions](#15-decisions)
16. [Success Metrics](#16-success-metrics)

---

## 1. Project Structure

### Repository Layout

```
ImplPlanViewer/
├── .github/workflows/        # build-and-deploy, checks, manual-rebuild
├── plan-viewer/              # Vue application
│   ├── config/               # Content security policy
│   ├── scripts/              # Checks of the built app
│   ├── src/
│   │   ├── assets/styles/    # Design tokens and global styles
│   │   ├── bootstrap/        # Loads the plan data
│   │   ├── components/       # common, detail, plan, repository, ui
│   │   ├── composables/
│   │   ├── data/             # Generated manifests, not in git
│   │   ├── router/
│   │   ├── stores/           # Pinia
│   │   ├── types/            # Contract between pipeline and app
│   │   ├── utils/            # parsers/ and validators/ are also used by scripts/
│   │   └── views/
│   └── tests/
├── scripts/                  # Pipeline
├── tests/scripts/            # Tests of the pipeline
├── docs/                     # deployment.md, components.md
├── INITIAL_DOCS/             # IDEA.md and this specification
├── DESIGN.md
├── TEMPLATE.md               # Template for plans
└── notify-plan-viewer.yml    # Workflow for source repositories
```

---

## 2. Data Layer Architecture

### 2.1 Data Flow Overview

```
GitHub API (Source Repos)
         ↓
   [Discovery Script]
         ↓
   [Fetch Script]
         ↓
   [Parse Script]
         ↓
   [Manifest Generator]
         ↓
Static JSON Files (bundled in build)
         ↓
Vite Build Process
         ↓
Vue App (runtime)
         ↓
Pinia Stores (state)
         ↓
Components (presentation)
```

### 2.2 Manifest Schema

The TypeScript types in `plan-viewer/src/types/` are the source of truth. The checks in `plan-viewer/src/utils/validators/` cover every field and are used by the pipeline and the app.

#### repositories.json
```typescript
interface RepositoriesManifest {
  version: string;                    // Schema version, see MANIFEST_VERSION
  generatedAt: string;                // ISO timestamp
  totalRepositories: number;
  repositories: Repository[];
}

interface Repository {
  id: number;                         // GitHub repository ID
  name: string;
  fullName: string;                   // org/repo-name
  description: string | null;
  htmlUrl: string;                    // GitHub URL
  defaultBranch: string;
  private: boolean;
  archived: boolean;
  disabled: boolean;
  topics: string[];
  planCount: number;
  loadStatus?: 'failed';              // Plans could not be loaded
  updatedAt: string;                  // ISO timestamp
}
```

#### {owner}-{name}-{id}-plans.json
```typescript
interface RepoPlansManifest {
  repository: string;                 // org/repo-name
  generatedAt: string;
  loadStatus?: 'failed';
  validation?: { errors: string[]; warnings: string[] };
  totalPlans: number;
  plans: PlanMetadata[];
}

interface PlanMetadata {
  id: string;                         // org/repo-name plus file name without .md
  repository: string;                 // org/repo-name
  number: number;                     // From the file name, 0 without a number
  path: string;                       // implementation-plans/001_name.md
  title: string;                      // Extracted from # header

  // Frontmatter
  type: PlanType;
  scope: string;
  priority: Priority;

  // Sections as Markdown, empty if missing
  objective: string;
  objectiveExcerpt: string;           // Beginning as plain text
  currentState: string;
  proposedChanges: ProposedChange[];
  implementationSteps: Phase[];
  testingStrategy: string;
  rollout: string;
  successCriteria: ChecklistItem[];
  notes: string;
  freeTextWithheld?: boolean;         // true = objective, currentState and notes left out on purpose

  completionPercentage: number | null; // null = unknown, no checkboxes or some are missing
  scopeAreas: ScopeArea[];            // For impact map

  // Metadata
  sourceUrl?: string;                 // GitHub file URL
  createdAt?: string;                 // First commit of the file
  updatedAt?: string;                 // Last commit of the file
  validationIssues: string[];         // What the parser could not read
}

type PlanType = 'feature' | 'enhancement' | 'bug fix' | 'refactor' | 'chore' | 'unknown';
type Priority = 'critical' | 'high' | 'medium' | 'low' | 'unknown';

interface ProposedChange {
  heading: string;                    // Change area name
  emoji?: string;
  what: string;
  why: string;
  how: string;
  details?: string;                   // Text without a What/Why/How label
}

interface Phase {
  number: number;
  name: string;
  steps: ChecklistItem[];
}

interface ChecklistItem {
  text: string;
  completed: boolean | null;          // null = no checkbox
}

interface ScopeArea {
  name: string;                       // Extracted area name
  source: 'frontmatter' | 'heading';
  changeType?: 'add' | 'modify' | 'remove'; // Missing if unclear
  mentions: number;                   // Frequency in text
}
```

Counters such as the number of phases or done steps are not part of the manifest, because they follow from the lists. The app fills in fields that are missing in manifests of version 1.

### 2.3 Data Validation Rules

**Repository Validation:**
- All fields must have the type from 2.2
- `htmlUrl` must be a valid http(s) URL
- `planCount` must match the number of plans in the manifest of the repository
- The manifest of the repository must exist

**Plan Validation:**
- All fields must have the type from 2.2, links must be http(s) URLs
- `repository` must be the repository of the manifest
- `id` must be unique across all repositories
- `number` comes from the start of the file name, both `001_name.md` and `1-implementation-plan-name.md` are allowed
- Missing frontmatter, sections or checkboxes do not stop a plan, they are listed in `validationIssues`

**Manifest Integrity:**
- Schema version must match expected version
- `generatedAt` must be valid ISO timestamp
- Cross-references between manifests must be valid
- Missing manifest files are errors, orphaned ones warnings

---

## 3. GitHub Actions Pipeline

### 3.1 Workflow Triggers

**Primary Trigger: repository_dispatch**
```yaml
on:
  repository_dispatch:
    types: [plans_updated, manual_rebuild]
```

It also runs on pushes to `main` that change the app or the pipeline.

**Manual Trigger:**
```yaml
on:
  workflow_dispatch:
```

**Scheduled Trigger:**
```yaml
on:
  schedule:
    - cron: '23 4 * * *'  # Daily, not on the hour
```

### 3.2 Job Structure

Checks, Discover Repositories, Fetch & Parse Plans (one job per repository), Build Vue Application, Deploy to GitHub Pages. The steps are described in [docs/deployment.md](../docs/deployment.md#pipeline-stages-build-and-deploy) and defined in `.github/workflows/build-and-deploy.yml`.

### 3.3 Script Specifications

#### discover-repositories.js

**Purpose:** Query GitHub API to find repositories with implementation plans

**Inputs:**
- Environment: `GITHUB_TOKEN`, `GITHUB_ORG`, `GITHUB_TOPIC`, `DISCOVERY_MODE`
- Optional: `INCLUDE_REPOS`, `EXCLUDE_REPOS`, `ALLOW_PRIVATE_REPOS`

**Process:**
1. Authenticate with GitHub API using token
2. Based on discovery mode:
   - **Topic mode:** Search for repos with specific topic in organization
   - **Org mode:** List all repos in organization
3. For each repo, check if `implementation-plans/` directory exists
4. Fetch repository metadata (description, topics, last updated, etc.)
5. Filter based on include/exclude lists; skip archived repos and private repos that are not approved
6. Sort by last updated (most recent first)

**Outputs:**
- JSON array of repository objects
- Count of discovered repositories

**Error Handling:**
- API rate limit exceeded: Respect retry-after, fail if the limit does not lift within 2 minutes
- Repository access denied, incomplete result or no repository found: Fail, so the published site stays unchanged
- Network errors: Retry with exponential backoff (max 3 attempts)

#### fetch-plans.js

**Purpose:** Fetch implementation plan files from a specific repository

**Inputs:**
- Repository object from discovery
- GitHub API token
- Optional: `EXCLUDE_PLANS`, plans that are left out

**Process:**
1. Authenticate with GitHub API
2. List the files directly in `implementation-plans/` with the contents API
3. Filter for Markdown files except `TEMPLATE.md` and excluded plans
4. For each file:
   - Fetch raw content
   - Store content with metadata (SHA, size, path)
5. Read the commits of each file to get created/updated dates (an error only leads to a warning)

**Outputs:**
- Array of file objects with content
- Metadata (files found, files loaded, total size)
- Errors and warnings

**Error Handling:**
- File not found or binary file: Skip, report as error
- API errors: Retry with backoff

#### parse-plans.js

**Purpose:** Parse markdown files into structured data with the parser of the app (`parsePlan`)

**Inputs:**
- Array of file objects with markdown content
- Repository metadata

**Process:**
1. For each markdown file:
   - Extract frontmatter from blockquote format
   - Validate required fields (Type, Scope, Priority)
   - Parse title from `# Implementation Plan:` header
   - Extract each section by heading
   - Parse Proposed Changes into What/Why/How structure
   - Parse Implementation Steps phases and checkboxes
   - Parse Success Criteria checkboxes
   - Calculate completion percentages
   - Extract scope areas for impact map
   - Detect change types from wording (add/modify/remove)
2. Validate every plan against the contract, a faulty plan is reported and left out
3. Report plan numbers that are used more than once

**Outputs:**
- Array of PlanMetadata objects
- Validation report (errors, warnings)
- Statistics (files found, files loaded, plans)

**Error Handling:**
- Missing frontmatter: Use `unknown`, log warning
- Invalid markdown structure: Best-effort parse, log errors
- Malformed checkboxes: Count as unchecked
- No checkbox at all: Completion is unknown (`null`), not 0 %
- Checkboxes or changes within a sub-section of free text: Completion is unknown (`null`), log warning
- Parse errors: Skip plan, include in error report

#### generate-manifests.js

**Purpose:** Combine parsed data into final manifest files

**Inputs:**
- Repository list
- Parsed plan data for each repository

**Process:**
1. Create `repositories.json`:
   - Combine all repository metadata
   - Add plan counts and statistics
   - Include generation timestamp
   - Calculate totals
2. For each repository, create `{owner}-{name}-{id}-plans.json`:
   - Include all plan metadata
   - Sort by plan number
   - Add repository reference
   - Include generation timestamp
3. Validate all manifests against schemas
4. Generate summary report

**Outputs:**
- `repositories.json` file
- Individual repo manifest files
- Validation report
- Build statistics JSON

**Error Handling:**
- Schema validation failure: Abort with detailed error
- Duplicate IDs: Skip the later plan and report it
- Missing repository result: Mark the repository as failed, publish the others
- No plans at all, for any reason: Abort, the published site stays unchanged

---

## 4. Frontend Application Architecture

### 4.1 Technology Stack Details

- Vue 3 with Composition API, TypeScript (strict mode), Vite
- Own components and design tokens, no UI library (see [DESIGN.md](../DESIGN.md#validity-and-decisions))
- Pinia for global state, Vue Router with history mode and one chunk per view
- LocalStorage for the theme and the last repository, everything else is in the address
- markdown-it for plan texts, Shiki for syntax highlighting

The versions are in `plan-viewer/package.json`.

### 4.2 Application Bootstrap

**main.ts Flow:**
1. Create Vue app instance and register the Pinia stores
2. Start loading the manifests. They are bundled as JavaScript in a file of their own
3. Register Vue Router. Its first guard waits until the stores are filled
4. Set up global error handler
5. Mount app to DOM

A placeholder stands in while the data loads. If it is missing or invalid, the page says so.

### 4.3 Responsive Design Breakpoints

The app is made for desktops from 1024px width. Phone and tablet layouts were dropped. The breakpoints are in [DESIGN.md](../DESIGN.md#responsive-breakpoints).

---

## 5. Component Specifications

Props, events and usage of all components are in [docs/components.md](../docs/components.md).

### 5.1 Common Components

#### AppHeader.vue

**Purpose:** Application header with navigation and controls

**Props:** None (uses global state)

**Structure:**
- App title and logo
- Repository selector (dropdown)
- Search bar (global)
- Theme toggle button
- GitHub repo link (to viewer source)

**Behavior:**
- Sticky header on scroll
- Repository selector updates route and filters

**State:**
- Reads: `usePlanList()`, `themeStore.mode`

#### RepositorySelector.vue

**Purpose:** Dropdown for switching repositories

**Props:**
- `repositories: Repository[]`
- `selected: Repository | null` - `null` stands for all repositories
- `isLoading?: boolean`

**Emits:**
- `select(repository: Repository | null)`

**Structure:**
- Native select with "All repositories" first
- Each repository with full name, plan count and whether it is private

#### ThemeToggle.vue

**Purpose:** Switch between light/dark modes

**Props:** None

**Structure:**
- Icon button (sun/moon icon)
- Tooltip indicating mode
- Smooth transition on toggle

**Behavior:**
- Cycles: system → light → dark → system
- Shows current mode in icon
- Persists to localStorage
- Applies instantly

**State:**
- Reads: `themeStore.mode`
- Writes: `themeStore.toggleMode()`

### 5.2 Plan List Components

#### PlanCard.vue

**Purpose:** Compact plan preview card for grid view

**Props:**
```typescript
{
  plan: PlanMetadata;
  to?: RouteLocationRaw | null;  // Makes the whole card a link
  compact?: boolean;
  highlight?: string;            // Search text to mark
}
```

**Structure:**
```
┌─────────────────────────────────┐
│ #001                  [TYPE]     │ ← Number + Type badge
│ Plan Title Here                  │ ← Title
│ ─────────────────────────────    │
│ Objective excerpt text...        │ ← Excerpt (2 lines)
│                                  │
│ [Scope] [Priority]  ●●●○○ 60%   │ ← Badges + Progress
│ Repository Name    2024-04-04   │ ← Repo + Date
└─────────────────────────────────┘
```

**Features:**
- Hover elevation effect
- Color-coded border by type
- Progress bar for completion
- Truncate long titles/excerpts

**State:**
- Read-only (props)

#### PlanFilters.vue

**Purpose:** Filter controls for plan list

**Props:** None

**Structure:**
- Type chips (feature, bug, refactor, etc.)
- Priority chips (critical, high, medium, low)
- Scope autocomplete (single scopes of the shown plans)
- Completion range slider (0-100%)
- Clear filters button

**Behavior:**
- Multiple selections allowed (OR logic within category)
- AND logic between categories
- Updates URL query params
- Shows active filter count badge

**State:**
- `usePlanList()`

#### PlanSort.vue

**Purpose:** Order of the plan list

**Structure:**
- Select with last update, number, priority and progress, each in both directions

**Behavior:**
- Updates URL query param `sort`
- Unknown values come last in both directions. Equal values: repository, number, title

#### PlanSearch.vue

**Purpose:** Full-text search across plans

**Props:** None

**Structure:**
- Search input with icon
- Debounced input (300ms)
- Clear button
- Keyboard shortcut hint (/)

**Behavior:**
- Focuses on `/` keypress
- Searches title, number, type, priority, scope and all published texts
- Case-insensitive, every word has to occur
- Highlights matches in results
- Updates URL query param. On the page of a plan only on `Enter`, which leads to the list

**State:**
- `useSearch()`

### 5.3 Plan Detail Components

#### PlanHeader.vue

**Purpose:** Detail view header section

**Props:**
```typescript
{
  plan: PlanMetadata;
  repository: Repository;
}
```

**Structure:**
```
┌────────────────────────────────────────────────┐
│ ← Back to Index      [Copy Link] [GitHub file]│
│                                                │
│ Repository Name › #001                         │
│                                                │
│ Implementation Plan: Title Here                │
│                                                │
│ [TYPE] [PRIORITY] [SCOPE] [SCOPE]             │
└────────────────────────────────────────────────┘
```

**Features:**
- Breadcrumb navigation
- Repository link badge
- Badge colors match theme
- Copy link button
- GitHub file link

#### ObjectiveBlock.vue

**Purpose:** Render Problem/Objective section

**Props:**
```typescript
{
  objective: string;
  currentState?: string;
}
```

**Structure:**
- Heading: "Problem / Objective"
- Rendered markdown content
- Subtle background panel
- Optional "Current State" subsection below

**Features:**
- Markdown rendering with proper styling
- Code blocks with syntax highlighting
- Links open in new tab

#### AIIntentCard.vue

**Purpose:** Single Proposed Change card

**Props:**
```typescript
{
  change: ProposedChange;
  index: number;
}
```

**Structure:**
```
┌─────────────────────────────────────┐
│ 1. Change Area Name 🚀              │ ← Heading
│ ─────────────────────────────────   │
│ │ What                              │ ← Expandable
│ │ Description of what...            │
│ │                                   │
│ │ Why                               │
│ │ Reason this is needed...          │
│ │                                   │
│ │ How                               │
│ │ Technical approach...             │
└─────────────────────────────────────┘
```

**Features:**
- Expandable (`BaseDisclosure`)
- What, Why and How side by side
- Markdown in each section
- Auto-expand first card

#### PhaseTimeline.vue

**Purpose:** Visual timeline of implementation phases

**Props:**
```typescript
{
  phases: Phase[];
}
```

**Structure:**
```
Phase 1          Phase 2          Phase 3
  ●                ●                ○
  │                │                │
[✓] Step A      [✓] Step C      [ ] Step E
[✓] Step B      [ ] Step D      [ ] Step F
```

**Features:**
- Phases side by side
- Color-coded phase dots (complete/partial/pending)
- Checkbox icons for steps
- Completed steps per phase

#### ScopeImpactMap.vue

**Purpose:** List of affected areas, grouped by kind of change, see [chapter 9](#9-scope-impact-map)

#### SuccessCriteria.vue

**Purpose:** Checklist with progress visualization

**Props:**
```typescript
{
  criteria: ChecklistItem[];
  isProgressUnknown?: boolean;
}
```

**Structure:**
```
Success Criteria (4/7 complete) [========>   ] 57%

☑ Criterion 1 text here
☑ Criterion 2 text here
☐ Criterion 3 text here
☑ Criterion 4 text here
```

**Features:**
- Progress bar with percentage
- Symbol and hidden text for the status (read-only)
- Markdown in criterion text
- Highlight completed vs pending

### 5.4 Layout Components

#### HomeView.vue (Index Page)

**Route:** `/` and `/:owner/:repo`

**Structure:**
```
┌──────────────────────────────────────┐
│ AppHeader [Repository ▼] [Search...] │
├──────────────────────────────────────┤
│ [Filters] [Sort]                     │
├──────────────────────────────────────┤
│ ┌─────┐ ┌─────┐ ┌─────┐             │
│ │Plan │ │Plan │ │Plan │   (Grid)    │
│ │ #1  │ │ #2  │ │ #3  │             │
│ └─────┘ └─────┘ └─────┘             │
│ ┌─────┐ ┌─────┐                     │
│ │Plan │ │Plan │                     │
│ │ #4  │ │ #5  │                     │
│ └─────┘ └─────┘                     │
├──────────────────────────────────────┤
│ AppFooter                            │
└──────────────────────────────────────┘
```

**Features:**
- Load repository from URL param
- Apply filters from URL query
- All cards at once, no pages
- Empty state if no plans
- Loading skeleton while the data loads

#### PlanDetailView.vue

**Route:** `/:owner/:repo/:number`. Without a unique number, the file name takes its place

**Structure:**
```
┌──────────────────────────────────────┐
│ PlanHeader                           │
├──────────────────────────────────────┤
│ ObjectiveBlock                       │
├──────────────────────────────────────┤
│ ┌──────────────┐ ┌─────────────┐    │
│ │ AI Intent    │ │ Scope Map   │    │
│ │ Cards        │ │             │    │
│ └──────────────┘ └─────────────┘    │
├──────────────────────────────────────┤
│ PhaseTimeline                        │
├──────────────────────────────────────┤
│ ┌──────────┐ ┌──────────┐           │
│ │ Testing  │ │ Rollout  │           │
│ └──────────┘ └──────────┘           │
├──────────────────────────────────────┤
│ SuccessCriteria                      │
├──────────────────────────────────────┤
│ NotesSection (collapsed)             │
├──────────────────────────────────────┤
│ MetadataFooter                       │
├──────────────────────────────────────┤
│ Navigation: [← Prev] [Next →]       │
└──────────────────────────────────────┘
```

**Features:**
- Load plan from URL params
- 404 if plan not found
- Keyboard nav to prev/next plan
- Scroll-to-section links
- Share button (copies URL)
- Print-friendly CSS

---

## 6. State Management

### 6.1 Pinia Stores

#### repositories.ts and plans.ts

- `useRepositoriesStore`: all repositories, `resolve(value)` finds one by ID, full name or unique short name
- `usePlansStore`: plans, time of the build and messages per repository, `resolve(repository, value)` finds a plan by number or ID

Both are filled once when the app starts. What is selected follows from the address, not from a store.

#### planList.ts

**State:**
```typescript
{
  repository: Repository | null;      // null: all repositories
  query: LocationQuery;               // Query of the list
}
```

Filters, search and order are read from `query`. Only the router writes this store, whenever the
address changes. Components change the address with `usePlanList()`.

#### theme.ts

`useThemeStore`: chosen mode (`system`, `light`, `dark`), system preference and the theme that follows from both.

#### appStatus.ts

`useAppStatusStore`: error that replaces the page, and whether the next page is still loading.

### 6.2 State Persistence

**LocalStorage Keys:**
- `impl-viewer-theme`: Theme mode
- `impl-viewer-last-repo`: Repository selected last. Only used if the address is just `/`

**SessionStorage Keys:**
- `impl-viewer-last-list`: Address of the last plan list, for the way back after a reload on the page of a plan

**URL State:**
- All repositories: `/?repo=all`
- Repository: `/:owner/:repo`
- Plan: `/:owner/:repo/:number`
- Filters: `?type=feature&priority=high&scope=api&completionMin=20&completionMax=80`
- Search: `?q=authentication`
- Order: `?sort=priority-desc`

---

## 7. Routing & Navigation

### 7.1 Route Definitions

| Path | Name | Page |
|------|------|------|
| `/` | `home` | List. Opens the repository selected last, otherwise all (`/?repo=all`) |
| `/:owner/:repo` | `repository` | List of a repository |
| `/:owner/:repo/:planId` | `plan-detail` | Plan. `planId` is the number, or the file name if the number is missing or not unique |
| `/:repoId` | `legacy-repository` | Old links, redirect to `repository` |
| `/404`, everything else | `not-found` | Not found |

Old plan links (`/:repoId/:planId`) match `repository` and are redirected as well.

### 7.2 Navigation Guards

- Before each route: wait for the data, check that repository and plan exist, redirect old links and other spellings to the one valid address
- After each route: set the document title, store the list for the way back
- Scroll position and focus go to the new page or to the section named in the link

There is no tracking of page views.

### 7.3 Link Sharing

**Generated URLs:**
- Home: `https://yourorg.github.io/ImplPlanViewer/`
- Repository: `https://yourorg.github.io/ImplPlanViewer/my-org/my-repo`
- Plan: `https://yourorg.github.io/ImplPlanViewer/my-org/my-repo/001`
- With filters: `https://yourorg.github.io/ImplPlanViewer/my-org/my-repo?type=feature&priority=high`

---

## 8. Markdown Processing

### 8.1 Frontmatter Parsing

**Input Format (Blockquote):**
```markdown
> **Type:** `feature`
> **Scope:** authentication module
> **Priority:** `high`
```

**Parser Logic:**
1. Extract lines starting with `>`
2. Match pattern: `> **{Key}:** {value}`
3. Remove quotes or backticks around the whole value
4. Validate against allowed values, `bugfix` and `bug-fix` mean `bug fix`
5. Report missing or invalid values and use `unknown`

**Allowed Values:**
```typescript
const ALLOWED_TYPES = ['feature', 'enhancement', 'bug fix', 'refactor', 'chore'];
const ALLOWED_PRIORITIES = ['critical', 'high', 'medium', 'low'];
```

### 8.2 Section Extraction

**Section Headers:**
- `## Problem / Objective`
- `## Current State`
- `## Proposed Changes`
- `## Implementation Steps`
- `## Testing Strategy`
- `## Rollout`
- `## Success Criteria`
- `## Notes`

**Extraction Algorithm:**
1. Split markdown by `##` headers outside of code blocks
2. Match header text (case-insensitive, ignoring numbers and emojis, with a list of common variants)
3. Content = text until next `##` or EOF, without separators at its end
4. Join sections with the same meaning
5. Report unknown headings

### 8.3 Proposed Changes Parsing

**Input Format:**
```markdown
## Proposed Changes

### 1. Authentication Module 🔐

- **What:** Add JWT-based authentication
- **Why:** Current session-based auth doesn't scale
- **How:** Use passport.js with JWT strategy
```

**Parser Logic:**
1. Find all `### N. [Name]` headings
2. Extract number, name, optional emoji
3. Extract text between heading and next `###`
4. Match bullet pattern: `- **{Key}:** {text}`
5. Group into What/Why/How structure, other text becomes `details`
6. Support multi-line values

### 8.4 Checkbox Parsing

**Patterns:**
- Unchecked: `- [ ]`, `- []`, `* [ ]`, `1. [ ]`
- Checked: `- [x]`, `- [X]`, `* [x]`, `1. [x]`
- Without a checkbox: status unknown (`completed: null`)

**Parser Logic:**
1. Read list items outside of code blocks, including wrapped lines and nested points
2. Assign steps to phases (numbered items, headings or bold lines)
3. Calculate the percentage from all checkboxes in steps and criteria, 100 % only if all are checked

### 8.5 Rendering Configuration

`plan-viewer/src/utils/parsers/markdownConfig.ts` configures markdown-it:

- Raw HTML is escaped
- Links open in a new tab, only addresses with a protocol become links
- External images are not loaded but linked
- Task lists are read-only
- Shiki colors the code blocks with the colors from [DESIGN.md](../DESIGN.md#code-colors)

---

## 9. Scope Impact Map

`ScopeImpactMap.vue` shows the areas of a plan as a list, grouped by kind of change. Selecting an area opens the proposed change it belongs to.

The list finally replaces the force-directed D3.js graph that this chapter described (decision of 2026-12-25). Look, behavior and reasons are in [DESIGN.md](../DESIGN.md#scope-map).

---

## 10. Theming System

Colors, fonts, spacing and shadows are defined in [DESIGN.md](../DESIGN.md) and as CSS variables in `plan-viewer/src/assets/styles/design-tokens.css`. The Vuetify themes, Material colors and Roboto fonts that this chapter listed do not apply.

- The app follows the system preference until the user chooses light or dark, and reacts when the preference changes
- `useTheme` sets the attribute `data-theme` on the `<html>` element, which switches all colors
- The choice is stored in the browser (see 6.2)

---

## 11. Testing Strategy

### 11.1 Unit Tests

**Parser Tests (`tests/unit/parsers/`):**
- Frontmatter extraction with various formats
- Section extraction with edge cases
- Checkbox parsing with different syntaxes
- Scope area extraction
- Change type detection

**Store Tests (`tests/unit/stores/`):**
- Repository selection and filtering
- Plan loading and retrieval
- Filter application logic
- Theme persistence
- State mutations

**Utility Tests (`tests/unit/utils/`):**
- Date formatting
- Text truncation
- Badge color assignment
- Validation functions

### 11.2 Component Tests

**Plan Component Tests (`tests/component/plan/`):**
- PlanCard renders correctly
- PlanCard handles missing data
- PlanFilters updates filters
- PlanSearch debounces input

**Detail Component Tests (`tests/component/detail/`):**
- PhaseTimeline calculates progress
- ScopeImpactMap groups areas
- SuccessCriteria renders checkboxes
- AIIntentCard expands/collapses

**Repository Tests (`tests/component/repository/`):**
- RepositorySelector shows repos
- RepositorySelector filters by search
- RepositoryCard displays metadata

### 11.3 Integration Tests

**Navigation Tests:**
- Routing between views
- URL persistence
- Back/forward navigation
- Deep linking to plans

**Filter Tests:**
- Multiple filter combinations
- URL sync with filters
- Clear filters resets state

**Theme Tests:**
- Theme toggle cycles modes
- System preference updates
- Theme persists across reloads

### 11.4 Test Data

Test data is invented and lives next to the tests:

- `plan-viewer/tests/support/createPlan.ts` - valid plan with overrides for stores and components
- `tests/scripts/support/plans.js` - complete Markdown plan for the pipeline tests
- `plan-viewer/tests/integration/pipelineContract.test.ts` - Markdown plans on their way through the scripts to the rendered page

### 11.5 Coverage Goals

- Overall: 80%
- Parsers: 90% (critical path)
- Stores: 85%
- Components: 75%
- Utilities: 90%

---

## 12. Build & Deployment

### 12.1 Vite Configuration

The settings are in `plan-viewer/vite.config.ts`: base path `/ImplPlanViewer/` for GitHub Pages, a separate chunk for Vue, no source maps, and a copy of `index.html` as `404.html` for deep links.

### 12.2 Asset Handling

**Manifest Files:**
- Imported as JSON modules
- Bundled as one JavaScript file in `dist/assets/`, loaded when the app starts
- Hashed filenames for cache busting

**Images/Icons:**
- A few own SVG paths in `BaseIcon`, no icon library

### 12.3 GitHub Pages Deployment

**Pages Settings:**
- Source: GitHub Actions
- Branch: Not applicable (Actions deploy)
- Custom domain: Optional

The upload and deploy steps are in `.github/workflows/build-and-deploy.yml`.

### 12.4 Performance Optimization

**Code Splitting:**
- Route-based lazy loading
- Vue in a chunk of its own, languages for syntax highlighting only when needed

**Bundle Analysis:**
- `npm run build:analyze` in `plan-viewer/`
- `npm run check:bundle` limits what every page loads, the limit is in `plan-viewer/scripts/check-bundle-size.mjs`

GitHub Pages sets the cache headers, the project cannot change them.

### 12.5 CI/CD Pipeline Summary

**Trigger Events:**
1. Repository dispatch from source repo
2. Manual workflow dispatch
3. Scheduled daily rebuild
4. Push to `main` that changes the app or the pipeline

**Caching:**
- Node modules cache
- No cache for repository lists and plan contents until run time or the API limit requires it (see `docs/deployment.md`)

---

## 13. Error Handling & Edge Cases

### 13.1 Data Validation

**Repository Level:**
- Missing `implementation-plans/` directory → Skip repo
- Directory without plan files → Include repo with 0 plans, log warning
- Plans cannot be loaded → Publish the other repositories, name this one as not loaded
- Approved private repository not accessible → Stop, the published site stays as it is

**Plan Level:**
- Missing or invalid type/priority → Use 'unknown', flag in UI
- Malformed markdown → Best-effort parse, show warnings in detail view
- Missing or empty sections → Show placeholder in UI, except for the optional notes

### 13.2 UI Error States

**Repository Selector:**
- No repositories found → Show message with setup instructions
- Repository failed to load → Marked as "not loaded"

**Plan List:**
- No plans in repository → Empty state with a message
- All plans filtered out → "No results" with clear filters button
- Failed repositories and unreadable plan files → Named above the list

**Plan Detail:**
- Plan not found → 404 view with link to index
- Gaps in the plan → List of warnings
- Text cannot be formatted → Shown as written, with reload option
- Scope map without areas → Show message

### 13.3 Network Resilience

**GitHub API:**
- Rate limit handling with exponential backoff
- No conditional requests with ETags as long as there is no cache, see 12.5
- Timeout after 30 seconds
- Retry failed requests (max 3 attempts)

**Build Pipeline:**
- Continue on repo fetch failure (don't fail entire build)
- Aggregate errors in summary report
- Deploy even if single repositories failed. Stop if discovery fails or there are no plans at all

### 13.4 Browser Compatibility

**Minimum Support:** the browsers of Vite's default target ([`baseline-widely-available`](https://vite.dev/config/build-options.html#build-target)), on desktops only

**Fallbacks:**
- No localStorage → Theme and last repository are forgotten after the visit
- No matchMedia → Default light theme

---

## 14. Future Enhancements (Out of Scope for MVP)

### 14.1 Advanced Features

**Plan Analytics:**
- Average completion rate per repository
- Common scope areas across repos
- Implementation velocity metrics

**Git Integration:**
- Link plans to implementing commits
- Show commit timeline on plan detail
- Detect plan completion from git history

**Collaboration Features:**
- Comments via GitHub Discussions API
- Plan status updates
- Team assignments

**AI Insights:**
- Detect duplicate/similar plans
- Suggest related plans
- Auto-categorize by scope

### 14.2 Technical Improvements

**Performance:**
- Virtual scrolling, only if lists far beyond 500 plans appear (see DESIGN.md)
- Service worker for offline support
- Progressive web app (PWA)

**Developer Experience:**
- Visual regression testing

**Accessibility:**
- WCAG 2.1 AA compliance audit
- Screen reader optimization
- Keyboard navigation improvements
- High contrast mode

---

## 15. Decisions

"Decided" was decided on purpose. "As built" describes what the app does today without a separate decision; it can be changed when there is a reason.

### 15.1 Technical Decisions

| Question | Answer | Status |
|----------|--------|--------|
| YAML frontmatter in addition to the blockquote format? | No, only the blockquote of `TEMPLATE.md` | As built |
| Maximum number of repositories? | 256, the limit of GitHub for matrix jobs. Discovery by topic finds at most 1,000 repositories | As built |
| Scope map as a graph? | No, a grouped list. An area opens its change and does not filter plans ([reasons](../DESIGN.md#scope-map)) | Decided 2026-12-25 |
| Pre-render content (SSG)? | No, client-side only. A copy of `index.html` as `404.html` makes direct links work | As built |
| Plan versions or history? | No, only the dates of the first and last commit | As built |
| Which file names? | `001_name.md` and `1-implementation-plan-name.md` | Decided 2026-12-24 |
| One parser or two? | One for pipeline and app, in `plan-viewer/src/utils/parsers/` | Decided 2026-12-24 |
| Cache for the GitHub API? | Only when run time or the API limit requires it ([limits](../docs/deployment.md#github-api-limits)) | Decided 2026-12-24 |
| Configuration file `.impl-plan-viewer.yml` in source repositories? | No, dropped for the MVP. Name, description and topics come from GitHub | Decided 2026-12-24 |

### 15.2 Publication

| Question | Answer | Status |
|----------|--------|--------|
| Which private repositories appear on the public site? | Only [explicitly approved](../README.md#public-site-and-private-repositories) ones, for now `JuniMods/JuniMods` | Decided 2026-12-24 |
| Are all sections published? | No. Objective, current state and notes are [left out by default](../README.md#free-text-of-plans) | Decided |
| Can single plans be left out? | Yes, with a [secret](../README.md#exclude-single-plans) | Decided |
| Analytics? | None. The app loads nothing from other hosts and does not track visits | Decided |

### 15.3 UX Decisions

| Question | Answer | Status |
|----------|--------|--------|
| Default order of the list? | Last update, newest first. Numbers repeat between repositories and many plans have none, and priorities do not show what is going on | Decided |
| OR or AND within a filter category? | OR within a category, AND between categories. In the search, every word has to occur | As built |
| Comparison of plans side by side? | No | As built |
| Bookmarks or favorites? | No. Selection, search and filters are in the address, so the browser can save them | As built |
| Hide completed plans? | No switch of its own. A maximum progress of 99 % does it, but also hides plans with unknown progress | As built |

### 15.4 Design Decisions

[DESIGN.md](../DESIGN.md#validity-and-decisions) contains these decisions with reasons.

| Question | Answer | Status |
|----------|--------|--------|
| Material Design? | No. Own design, Vuetify is removed | Decided 2026-12-24 |
| Mobile-first or desktop-first? | Desktop only, from 1024px width | Decided 2026-12-24 |
| Icon set? | None, a few own SVG icons | Decided |
| Animations? | Subtle ones only | As built |
| Own branding per repository? | No, dropped together with `.impl-plan-viewer.yml` | Decided 2026-12-24 |

---

## 16. Success Metrics

### 16.1 Performance Metrics

- [ ] Initial page load: <2s (3G connection)
- [ ] Time to interactive: <3s
- [ ] Plan detail view render: <300ms
- [ ] Search results: <100ms latency
- [ ] Lighthouse score: >90 (Performance, Accessibility, Best Practices)

### 16.2 Functional Metrics

- [ ] Successfully aggregates from 10+ repositories
- [ ] Handles 100+ plans per repository
- [ ] Zero crashes in 1 hour of continuous use
- [ ] All filters work with 1000+ total plans
- [ ] Theme switching works in all views

### 16.3 Code Quality Metrics

- [ ] Test coverage >80%
- [ ] Zero TypeScript errors
- [ ] Zero ESLint errors
- [ ] Bundle size within the limit of `npm run check:bundle`
- [ ] Build time <5 minutes (50 repos)
