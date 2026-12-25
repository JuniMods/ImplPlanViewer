# Implementation Plan Viewer

A centralized GitHub Pages dashboard that aggregates and visualizes AI-generated implementation plans from multiple repositories. Transform raw markdown planning documents into an interactive, searchable visual interface with phase tracking, scope impact maps, and cross-repository insights.

[![Built with Vue](https://img.shields.io/badge/Built%20with-Vue%203-4FC08D?logo=vue.js)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript)](https://www.typescriptlang.org/)

## 🎯 Overview

When AI agents generate implementation plans as structured markdown files, they're powerful reference documents but difficult to browse, compare, and track. This viewer solves that problem by:

- **Aggregating** implementation plans from multiple repositories automatically
- **Visualizing** plan structure, scope, and progress with rich UI components
- **Tracking** completion status across phases and repositories
- **Discovering** which project areas are affected by each plan
- **Switching** between repositories to view plans from different projects

## 🏗️ Architecture

### Centralized Multi-Repository Design

```
┌─────────────────────────────────────────────────────────────┐
│  Source Repository A                                         │
│  ├── implementation-plans/                                   │
│  │   ├── 001_add_auth.md                                    │
│  │   └── 002_refactor_api.md                                │
│  └── .github/workflows/notify-plan-viewer.yml  ─────┐       │
└──────────────────────────────────────────────────────┼───────┘
                                                       │
┌──────────────────────────────────────────────────────┼───────┐
│  Source Repository B                                 │       │
│  ├── implementation-plans/                           │       │
│  │   └── 001_improve_ci.md                          │       │
│  └── .github/workflows/notify-plan-viewer.yml  ─────┤       │
└──────────────────────────────────────────────────────┼───────┘
                                                       │
                        repository_dispatch webhook    │
                                   │                   │
                                   ▼                   │
┌─────────────────────────────────────────────────────┼───────┐
│  ImplPlanViewer (This Repository)                   │       │
│                                                      │       │
│  Triggered by: repository_dispatch from sources ────┘       │
│                                                              │
│  GitHub Actions Workflow:                                    │
│  1. Auto-discover repos (by org/topic)                       │
│  2. Fetch plans via GitHub API (supports private repos)      │
│  3. Parse markdown & generate manifest                       │
│  4. Build Vite + Vue app with pre-fetched data               │
│  5. Deploy to GitHub Pages                                   │
│                                                              │
│  Output: plan-viewer/dist/ (static site)                     │
│  ├── index.html, 404.html                                    │
│  └── assets/   app and plan data, bundled as JavaScript      │
└──────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
                          GitHub Pages (Static Site)
                      https://yourorg.github.io/ImplPlanViewer
```

### How It Works

1. **Source repositories** contain implementation plans in `implementation-plans/` folder
2. When plans change, source repos trigger this viewer via **repository_dispatch** webhook
3. **GitHub Actions** in this repo:
   - Runs on every notification and once a day
   - Discovers the repositories with plans in the organization, optionally only those with a topic
   - Fetches implementation plan files via GitHub API (with token for approved private repos)
   - Parses markdown to extract metadata and content
   - Generates static JSON manifests per repository
   - Builds Vue SPA with Vite, bundling pre-fetched data
   - Deploys to GitHub Pages
4. **Users** browse the static site with instant navigation (no runtime API calls)

## ✨ Features

### 📊 Plan Index View
- Card-based layout showing the plans of all repositories or of a single one
- Filter by repository, type, priority, scope and progress
- Sort by last update (default), number, priority or progress. Plans without a value come last.
- Color-coded badges for quick visual scanning
- Search titles, numbers (`#007`), scopes and all published texts. A plan has to contain every word. Objective, current state and notes are only found if the pipeline publishes them.

### 📄 Plan Detail View
Rich structured rendering of each plan:

- **Header Band**: Plan number, title, type/priority/scope badges
- **Objective Block**: Highlighted problem statement and goals
- **AI Intent Cards**: Expandable What/Why/How layout from "Proposed Changes"
- **Scope Impact Map**: Affected project areas, grouped by kind of change
- **Phase Progress Timeline**: Horizontal timeline with checkbox completion tracking
- **Testing & Rollout Panels**: Side-by-side strategy display
- **Success Criteria Checklist**: Visual completion percentage bar
- **Notes Section**: Collapsible additional context

### 🔄 Repository Selector
- Dropdown to switch between tracked repositories
- Shows plan count per repository
- Auto-updates when new repos are discovered
- Selection, search, filters and order are part of the URL, so links, reloads and "Back" show the same list
- Remembers the last selected repository for the start page

### 🔗 Links
- Start page: `/` opens the repository that was selected last, otherwise all repositories
- All repositories: `/?repo=all`, e.g. `/?repo=all&type=feature&q=login&sort=priority-desc`
- Repository: `/<owner>/<repo>`, e.g. `/my-org/my-repo?type=feature&priority=high`
- Plan: `/<owner>/<repo>/<number>`, e.g. `/my-org/my-repo/001`. If a plan has no number or shares it with another plan, its file name takes the place of the number.
- Links in the old format (`/<repo or ID>/<plan ID>`, `/?repo=<repo>`) redirect to the new address
- The build writes a copy of `index.html` as `404.html`, so GitHub Pages also opens the app for deep links and reloads (with status 404)

### 🎨 Theming
- Light and dark modes
- System preference detection as default
- Persistent toggle switch
- Colors, fonts and spacing follow [DESIGN.md](DESIGN.md)

### ⌨️ Keyboard Navigation
- `←` / `→` to navigate between plans, in the order of the repository regardless of filters and sorting
- `Esc` to return to index
- `/` to focus search. On the page of a plan, `Enter` shows the results in the list.

### 🩺 Missing and incomplete data
- Repositories whose plans could not be loaded are named above the list and marked as "not loaded" in the selection. Links to their plans explain that, too.
- Plan files that could not be read, and invalid entries in the data, are listed above the plans with file and field. Everything else is still shown.
- Plans with gaps carry the number of their warnings on the card. The page of the plan lists them.
- A placeholder stands in while a page loads. If a file does not arrive, the page says so and offers another try at the same address.

## 🚀 Getting Started

### Prerequisites
- Node.js 26 LTS and npm (`.nvmrc` sets the version for CI and local development)
- Only for real plans: a GitHub token with access to repositories containing plan files

### 1) Clone and install

```bash
git clone https://github.com/YOUR_ORG/ImplPlanViewer.git
cd ImplPlanViewer
npm --prefix plan-viewer install
```

### 2) Create the plan data

The app contains its plans, so without this step it only shows an error. From the repository root:

```bash
npm run data:demo # Invented plans, needs neither token nor network
```

For real plans, copy `.env.example` to `.env`, set at least `GITHUB_TOKEN` and `GITHUB_ORG`, then run:

```bash
npm run data:fetch # Runs all pipeline steps for the repositories of GITHUB_ORG
```

Both commands replace the files in `plan-viewer/src/data/`, which git ignores, and read `.env` if it exists. A repository that cannot be loaded counts as failed, as in the workflow.

### 3) Run the app locally

```bash
npm --prefix plan-viewer run dev
```

Open `http://localhost:5173/ImplPlanViewer/`.

### 4) Validate locally

From the repository root. Every pull request runs the same commands:

```bash
npm run lint
npm run format # Check formatting, fix with: npm run format:write
npm run test:pipeline
npm run test:coverage # App tests. Fails if too little of the app is covered, limits: vitest.config.ts
npm run data:demo # The browser tests need the invented plans
npm run build
npm run check:bundle # Size of what every page loads. The plans are not part of it
npm run test:browser # Tests the build in Chromium
```

`npm test` runs the pipeline and app tests without coverage. The browser tests need a browser once: `npx playwright install --only-shell chromium` in `plan-viewer/`.

Optional, from `plan-viewer/`:

```bash
npm run build:analyze # Optional: generates dist/bundle-analysis.html
npm run perf:bundle  # Optional: alias for bundle analysis build
npm run perf:lighthouse # Optional: builds and measures the start page with Lighthouse, needs Chrome
npm run test:cross-browser # Optional: browser tests in Chromium, Firefox and WebKit (npx playwright install)
```

## 🔧 Configuration

### Root script environment (`.env`)

```env
GITHUB_TOKEN=
DISCOVERY_MODE=org
GITHUB_ORG=
GITHUB_TOPIC=impl-plan-viewer
INCLUDE_REPOS=
EXCLUDE_REPOS=
EXCLUDE_PLANS=
ALLOW_PRIVATE_REPOS=
PUBLISH_FREE_TEXT=
REPOSITORY=owner/repo
MANIFEST_DATA_DIR=plan-viewer/src/data
MANIFEST_INPUT=
PARSE_INPUT=
```

> For GitHub repository **Variables** (Actions UI), use non-reserved names:
> `IMPLPLAN_ORG`, `IMPLPLAN_TOPIC`, `IMPLPLAN_DISCOVERY_MODE`, `IMPLPLAN_INCLUDE_REPOS`,
> `IMPLPLAN_EXCLUDE_REPOS`, `IMPLPLAN_ALLOW_PRIVATE_REPOS`, `IMPLPLAN_PUBLISH_FREE_TEXT`.

- `npm run data:demo` and `npm run data:fetch` read this file. For a single script, load it yourself: `node --env-file=.env scripts/discover-repositories.js`.
- `MANIFEST_DATA_DIR` is the folder that `generate-manifests.js` writes and `validate-manifests.js` checks.
- `MANIFEST_INPUT` and `PARSE_INPUT` contain JSON text, not a path. Without them, the scripts read from stdin.

The app itself needs no variables. Vite exposes none of them to the public JavaScript bundle (`envPrefix` in `plan-viewer/vite.config.ts`).

### Content Security Policy

The production build adds a Content Security Policy as a meta tag, because GitHub Pages cannot send custom headers. It is defined in `plan-viewer/config/contentSecurityPolicy.ts` and does not apply to `npm run dev`; use `npm run build` and `npm run preview` to test it.

- Scripts run only from the site itself. Inline scripts and `eval` are blocked.
- External images in plans are not loaded. The plan shows a link to the image instead.

### Discovery modes

- `org` (default, recommended): scans all repositories in `GITHUB_ORG`
- `topic`: only repositories in `GITHUB_ORG` that are tagged with `GITHUB_TOPIC`

Both modes need `GITHUB_ORG`, skip archived repositories and skip private repositories unless they are approved (see [Public site and private repositories](#public-site-and-private-repositories)).

`INCLUDE_REPOS` limits the site to the listed repositories, `EXCLUDE_REPOS` removes repositories and always wins. Both take comma-separated names (`name` or `owner/name`).

Discovery fails, and the published site stays as it is, if a GitHub request fails, an approved repository is not accessible, an `INCLUDE_REPOS` entry matches nothing, or no repository with plans is found.

### Free text of plans

The sections Problem / Objective, Current State and Notes are left out by default. `parse-plans.js` drops them before anything is stored, and the site shows a short hint instead. Set the variable `IMPLPLAN_PUBLISH_FREE_TEXT` to `true` to publish them, or `PUBLISH_FREE_TEXT=true` when you run the script yourself. Any other value, or none, leaves them out.

- The setting applies to all repositories, from the next new run of **Build and Deploy** on.
- Free text is recognized by its heading, on any level: `## Notes`, `### Notes`, or `Notes` with `-----` or `=====` below. The heading must be the name of a section:
  - _Problem_, _Objective_ or _Goal_ (also in the plural), _Problem / Objective_, _Problem / Goal_, _Current State_, _Notes_ or _Note_
  - optionally with a number, an emoji, _Additional_, _Further_, _General_, _More_ or _Other_ in front, _Statement_ behind, or brackets at the end: `### 2. Additional Notes`, `### Notes (for later)`
- As a sub-section, it ends at the next heading of the same or a higher level. After that, the section around it goes on.
- A bold line or a line in a quote counts only if the whole line is one of these names without any addition, such as `**Notes:**` or `> **Current State**`. Such free text ends at the next heading, not at the next bold line. `**Note:**` does not count.
- If a sub-section of free text contains checkboxes, or What, Why or How of a change, the progress of the plan is unknown and the summary of the job that parses the plans shows a warning. The same applies below an unknown heading with `-----` or `=====` below it. This does not depend on the setting.
- Headings in fenced code blocks, in comments and in lines with an indentation of four or more spaces are content. If a fenced code block or comment does not seem to be closed, the headings in it count. If several ends are missing, this cannot always be noticed.
- Sections of the first or second level with an unknown heading never appear.
- **Everything else in the other sections is always published.** This includes sub-headings with any other wording, such as `### Background`, `### Release notes` or `### Notes on the costs`, labels within the text such as `- **Note:** …` or `**Notes.** …`, headings in lists, and HTML such as `<h2>Notes</h2>`.
- The setting changes nothing but the free text itself. While it is left out, the summary of the job that parses the plans only counts unknown headings and free text within other sections instead of naming them.

### Manual pipeline commands (optional)

```bash
# Discover repositories with implementation-plans/
node scripts/discover-repositories.js

# Fetch plan markdown files for one repository
REPOSITORY=owner/repo node scripts/fetch-plans.js

# Parse plans to structured JSON (reads JSON from stdin or PARSE_INPUT)
node scripts/parse-plans.js < fetched.json

# The same with objective, current state and notes
PUBLISH_FREE_TEXT=true node scripts/parse-plans.js < fetched.json

# Combine discovery and parsed results (a folder with one JSON file per repository)
node scripts/collect-parsed-results.js discovery.json parsed/ > manifest-input.json

# Generate manifests (reads JSON from stdin or MANIFEST_INPUT)
node scripts/generate-manifests.js < manifest-input.json

# Validate generated manifests
node scripts/validate-manifests.js plan-viewer/src/data
```

## 🔐 GitHub Setup

These steps set up the viewer itself, here in the `JuniMods` organization. Then [connect the source repositories](#-connect-a-source-repository).

### Public site and private repositories

> ⚠️ **The GitHub Pages site is public, and so are this repository's workflow logs and artifacts.** Everything in the plans of an approved private repository, plus its name, description and topics, can be read by anyone. Only the [free text](#free-text-of-plans) is left out by default.

- Private repositories are skipped by default, even if the token can read them. A repository whose visibility is unknown is treated as private.
- Approve a private repository by listing it as `owner/name` in the variable `IMPLPLAN_ALLOW_PRIVATE_REPOS` (comma-separated). Do this only after the [steps before it](#-connect-a-source-repository), because the next run publishes its plans. Without the variable, the workflow default `JuniMods/JuniMods` applies.
- The variable replaces the default, so keep `JuniMods/JuniMods` in the list if it should stay on the site.
- To take an approved repository off the site, remove it from the list or add it to `IMPLPLAN_EXCLUDE_REPOS`, then rebuild.
- Do not put other private repositories into any of these variables: their values appear in the public workflow logs, and unapproved repositories are skipped anyway.

#### Exclude single plans

Create the Actions **secret** (not a variable) `IMPLPLAN_EXCLUDE_PLANS` with the numbers of the plans that should not be published:

```text
acme/garden:12,15; acme/kitchen:3
```

- `12` matches files whose name starts with this number, with or without leading zeros: `012_name.md` and `12-implementation-plan-name.md`, but not `112_name.md` or `120_name.md`. Plans without a number at the start of the file name cannot be excluded.
- Separate repositories with `;`. Upper and lower case make no difference in repository names. Without the secret, nothing is excluded.
- An invalid value stops the run, and the published site stays as it is.
- Numbers and repositories that do not exist are ignored without a message. Check the site after a change, and update the secret if a repository or plan is renamed.
- Only the plan itself is left out. If another plan mentions it, that text is still published.
- After a change, start a new run. When it has succeeded, delete the earlier runs, because they still contain data about the plans. See [Excluded plans](docs/deployment.md#excluded-plans).

### 1) Configure ImplPlanViewer repository settings

In `JuniMods/ImplPlanViewer`:

1. Go to **Settings → Pages** and set **Source = GitHub Actions**.
2. Go to **Settings → Actions → General** and ensure Actions are enabled.
3. Leave **Workflow permissions** on the same page at **Read repository contents and packages permissions**. The workflows request the additional permissions they need themselves.
4. Protect `main` under **Settings → Rules → Rulesets**: require a pull request and the status check `Quality checks`, and block force pushes. The token of the source repositories needs write access to this repository, see below.

### 2) Add repository variables (non-reserved names)

In **Settings → Secrets and variables → Actions → Variables**, add:

- `IMPLPLAN_ORG=JuniMods`
- `IMPLPLAN_DISCOVERY_MODE=org` (or `topic`)
- `IMPLPLAN_TOPIC=impl-plan-viewer` (used when discovery mode is `topic`)
- `IMPLPLAN_ALLOW_PRIVATE_REPOS`, `IMPLPLAN_INCLUDE_REPOS`, `IMPLPLAN_EXCLUDE_REPOS` (optional, see above)
- `IMPLPLAN_PUBLISH_FREE_TEXT=true` (optional, see [Free text of plans](#free-text-of-plans))

> GitHub does not allow custom variable names starting with `GITHUB_`, so this project uses `IMPLPLAN_*` variable names in GitHub settings and maps them internally in workflows.

### 3) Create the tokens

There are two tokens with different tasks. Never use one for both.

| | `GH_PAT` | `PLAN_VIEWER_TOKEN` |
|---|---|---|
| Task | Reads the plans of approved private repositories | Tells the viewer that plans have changed (`repository_dispatch`) |
| Needed | If a private repository is [approved](#public-site-and-private-repositories). For public ones, the automatic `GITHUB_TOKEN` is enough. | Only for updates right after a change. Without it, the daily run picks them up. |
| Repository access | **Only select repositories**: the approved private ones | **Only select repositories**: `ImplPlanViewer` and nothing else |
| Repository permissions | **Contents: Read-only** | **Contents: Read and write** |
| Stored as Actions secret in | `ImplPlanViewer` | Each source repository |

GitHub adds **Metadata: Read-only** to both. They need no other permission, according to GitHub's [list of permissions per request](https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens).

GitHub allows `repository_dispatch` only with write access to **Contents**, so `PLAN_VIEWER_TOKEN` could also push to the viewer. That is why it gets access to this one repository only and `main` should be protected.

To create a token ([GitHub's instructions](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens#creating-a-fine-grained-personal-access-token)):

1. Go to **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token** of your account. It must have the access that the token should get.
2. Select the organization as **Resource owner**, not your own account.
3. Set an **Expiration**. Organizations allow at most 366 days [by default](https://docs.github.com/en/organizations/managing-programmatic-access-to-your-organization/setting-a-personal-access-token-policy-for-your-organization).
4. Set repository access and permissions as in the table.
5. If you are not an owner of the organization, an owner may have to approve the token. Until then it can only read public repositories.
6. Save it under **Settings → Secrets and variables → Actions → Secrets** of the repository named in the table.

Do not use classic tokens: their `repo` scope covers every repository your account can access.

#### Renew a token

Note the expiry date of both tokens in a calendar. An expired token is easy to miss, because the published site stays online:

| Expired | What happens |
|---|---|
| `GH_PAT` | **Discover Repositories** fails in every run of **Build and Deploy**, and the site is no longer updated. |
| `PLAN_VIEWER_TOKEN` | **Notify ImplPlanViewer** fails in the source repositories. The site is only updated by its daily run. |

1. Open the token in your account settings and select **Regenerate token**, with a new expiration.
2. Replace the secret, for `PLAN_VIEWER_TOKEN` in every source repository. The old value no longer works.
3. Test it: run **Build and Deploy** here for `GH_PAT`, or **Notify ImplPlanViewer** in the source repository for `PLAN_VIEWER_TOKEN`.

### 4) Verify end-to-end

1. In ImplPlanViewer, run **Actions → Build and Deploy → Run workflow**.
2. Confirm jobs succeed:
   - Checks
   - Discover Repositories
   - Fetch & Parse Plans (one job per repository)
   - Build Vue Application
   - Deploy to GitHub Pages
3. Open the Pages URL and confirm that approved private repositories are included and no other private repository is.

## 📤 Connect a Source Repository

The repository must belong to the organization in `IMPLPLAN_ORG`. Below, `acme/garden` is an example for the source repository.

Follow the steps in this order. The plans appear on the public site with the first run of **Build and Deploy** that finds and may read them, and runs also start on their own, at least once a day. So decide what may be published first and release the repository last.

**1. Write the plans, but do not push them yet.** In the source repository, with this repository next to it:

```bash
mkdir -p implementation-plans .github/workflows
cp ../ImplPlanViewer/TEMPLATE.md implementation-plans/
cp ../ImplPlanViewer/notify-plan-viewer.yml .github/workflows/ # Only for step 4
```

Write each plan with the structure that `TEMPLATE.md` shows below its first line `---`. The files go directly into `implementation-plans/`, for example `001_add_auth.md` or `1-implementation-plan-add-auth.md` (see [Naming Convention](#naming-convention)). Subfolders and `TEMPLATE.md` itself are not read.

**2. Decide what may be published.** Read [Public site and private repositories](#public-site-and-private-repositories), then in ImplPlanViewer:

1. Go through all plans of the repository. Add those that must not appear on the site to the secret `IMPLPLAN_EXCLUDE_PLANS`, see [Exclude single plans](#exclude-single-plans). Keep the entries that are already needed: GitHub does not show the old value, and the new one replaces it.
2. Check the variable `IMPLPLAN_PUBLISH_FREE_TEXT`. It applies to all repositories: with `true`, the [free text](#free-text-of-plans) of the new plans is published too, with any other value or none it is left out.

**3. Release the repository.** Which of these steps apply depends on the repository and the [variables](#2-add-repository-variables-non-reserved-names) of ImplPlanViewer:

1. Only if the repository is private: add it to the **Repository access** of [`GH_PAT`](#3-create-the-tokens). This does not publish anything yet.
2. Push the plans to the default branch. **For a public repository, this publishes them**, unless step 4 or 5 of this list applies.
3. Only if it is private: add it to `IMPLPLAN_ALLOW_PRIVATE_REPOS`, for example `acme/kitchen,acme/garden`. **This publishes the plans**, unless step 4 or 5 of this list applies. If `GH_PAT` cannot read the repository yet, every run fails.
4. Only if `IMPLPLAN_INCLUDE_REPOS` is set: add the repository there. The list only limits what discovery finds. A private repository that is not approved yet makes every run fail.
5. Only with `IMPLPLAN_DISCOVERY_MODE=topic`: add the topic from `IMPLPLAN_TOPIC` (`impl-plan-viewer`) to the source repository. `IMPLPLAN_INCLUDE_REPOS` does not replace it.

> ⚠️ **From now on, new plans are published on their own** as soon as they are on the default branch and the next run starts. If a new plan must not appear, add its number to `IMPLPLAN_EXCLUDE_PLANS` **before** you push it.

**4. Optional: update the site right after a change.** Without this step, the daily run picks up changes.

1. Commit `.github/workflows/notify-plan-viewer.yml` from step 1 to the default branch, whatever its name. If you use your own copy of the viewer, change the repository in the URL.
2. Add the Actions secret [`PLAN_VIEWER_TOKEN`](#3-create-the-tokens) to the source repository.

The workflow runs when files in `implementation-plans/` change on the default branch, once a week, and by hand. It fails if GitHub rejects the event.

**5. Check the result.**

1. Run **Actions → Notify ImplPlanViewer → Run workflow** in the source repository. If it fails because GitHub answers with 401, 403 or 404, the token is missing, has expired or lacks access. Without step 4, run **Build and Deploy** in ImplPlanViewer instead.
2. Open the new run of **Build and Deploy** in ImplPlanViewer. Its summary has a row for the repository, in which **Files found** and **Plans published** should be the same. Below the table, it names the plans with errors and warnings. If the row is missing, go back to step 3.
3. Open the site and select the repository.

There is no configuration file in the source repository. `.impl-plan-viewer.yml` from the first design (display name, icon, category) was dropped for the MVP and is not read. Name, description and topics come from GitHub.

## 📋 Plan File Format

Plans must follow the template structure:

```markdown
# Implementation Plan: [Title]

> **Type:** `feature` | `enhancement` | `bug fix` | `refactor` | `chore`
> **Scope:** [short area names, comma-separated, e.g. client, server, ci]
> **Priority:** `critical` | `high` | `medium` | `low`

---

## Problem / Objective
[One paragraph description]

## Current State
[What exists today]

## Proposed Changes
### 1. [Change Area]
- **What:** Description
- **Why:** Justification
- **How:** Technical approach

## Implementation Steps
1. **Phase 1: [Name]**
   - [ ] Step A
   - [ ] Step B

## Testing Strategy
[How to verify correctness]

## Rollout
[Deployment approach]

## Success Criteria
- [ ] Criterion 1
- [ ] Criterion 2

## Notes
[Optional: tradeoffs, alternatives, follow-ups]
```

### What the parser accepts

The pipeline and the app share one parser, `plan-viewer/src/utils/parsers/`. It is more tolerant than the template:

- Sections are recognized regardless of case, leading numbers and trailing emojis, plus a few common variants such as `## Testing` or `## Problem/Objective`. Other `##` headings are not shown.
- Phases can be numbered items, `###` headings or bold lines. A flat list becomes one phase. A phase may have a checkbox itself, but only those of its steps count.
- Comments (`<!-- … -->`) that start at the beginning of a line are ignored.
- Progress is the share of ticked checkboxes in Implementation Steps and Success Criteria. Steps without a checkbox are shown without a status. A plan without any checkbox has no progress instead of 0 %.
- Every part of the scope becomes an area in the scope map, so use short names that are the same in all plans. Text in brackets is not split.

- A missing or unknown type or priority is shown and filtered as "unknown", not replaced with a guess.

Whatever the parser cannot read is listed as a warning on the page of the plan and in the summary of the workflow run. The plan is published anyway. Warnings about [free text](#free-text-of-plans) that is left out only appear in the summary of the job that parses the plans.

### Naming Convention
Two forms of file names are allowed in `implementation-plans/`:
- `001_add_authentication.md`
- `1-implementation-plan-add-authentication.md`

The number at the start, followed by `_` or `-`, is the plan number, with or without leading zeros. It should be unique in the repository, because it is part of the link. Without a number the plan is still published, with a warning. `TEMPLATE.md` is ignored.

## 🛠️ Tech Stack

| Category | Technology | Purpose |
|----------|-----------|---------|
| **Framework** | Vue 3 | Reactive UI components |
| **Language** | TypeScript | Type safety, also for the parser that the pipeline shares |
| **Build Tool** | Vite | Fast dev server and optimized builds |
| **Styling** | Scoped CSS + design tokens | Own components, see [DESIGN.md](DESIGN.md) |
| **Routing** | Vue Router | Client-side navigation |
| **State** | Pinia | Centralized state management |
| **Markdown** | markdown-it + Shiki | Rendering of plan texts, syntax highlighting |
| **Testing** | Vitest + jsdom, Playwright | Unit and DOM tests, tests of the build in a browser |
| **Linting** | ESLint + Prettier | Code quality and formatting |
| **CI/CD** | GitHub Actions | Automated build and deploy |

## 🤝 Contributing

### Adding Features

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make changes in `plan-viewer/src/`
4. Write tests for new functionality
5. Ensure all checks pass (see [Validate locally](#4-validate-locally))
6. Commit: `git commit -m 'Add amazing feature'`
7. Push: `git push origin feature/amazing-feature`
8. Open a Pull Request

### Reporting Issues

Use the issue tracker for:
- Bug reports (parsing errors, rendering issues)
- Feature requests (new visualizations, filters)
- Documentation improvements

## 📊 Project Status

The viewer is in use at [junimods.github.io/ImplPlanViewer](https://junimods.github.io/ImplPlanViewer/). The first version (MVP) from the original design is complete: pipeline, plan list, plan details, scope map, several repositories, themes and keyboard navigation.

Possible next steps, none of them scheduled, are listed in the [specification](INITIAL_DOCS/MORE_SPECIFIC_PLAN.md#14-future-enhancements-out-of-scope-for-mvp).

## 📄 License

No license has been chosen yet, so the repository contains no license file.

## 🔗 Documentation

| Document | Content |
|---|---|
| This README | Getting started, configuration, tokens, connecting repositories |
| [DESIGN.md](DESIGN.md) | How the app looks, and why |
| [docs/deployment.md](docs/deployment.md) | Pipeline, failures, reruns, API limits |
| [docs/components.md](docs/components.md) | Vue components |
| [TEMPLATE.md](TEMPLATE.md) | Template for plans |
| [Decisions](INITIAL_DOCS/MORE_SPECIFIC_PLAN.md#15-decisions) | Product decisions with reasons |
| [INITIAL_DOCS](INITIAL_DOCS/IDEA.md) | Original proposal and [specification](INITIAL_DOCS/MORE_SPECIFIC_PLAN.md). Where they differ from the documents above, those apply. |

## 💡 Inspiration

Created to solve the challenge of tracking AI-generated implementation plans across multiple projects. When you have dozens of repositories with AI-assisted development, each generating detailed implementation plans, you need a centralized way to visualize, track, and understand what's being built where.

---

**Built with ❤️ for AI-assisted development workflows**
