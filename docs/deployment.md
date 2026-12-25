# Deployment Guide

This guide documents how ImplPlanViewer deploys to GitHub Pages and which events trigger rebuilds.

## Workflow Files

- `.github/workflows/build-and-deploy.yml`
- `.github/workflows/manual-rebuild.yml`

## GitHub Pages Setup

1. Open **Repository Settings → Pages**.
2. Set **Source** to **GitHub Actions**.
3. Ensure the default branch is `main`.
4. Confirm Actions are enabled for the repository.

The other settings, including the protection of `main`, are in the [README](../README.md#1-configure-implplanviewer-repository-settings).

`build-and-deploy.yml` already configures required permissions:
- `contents: read`
- `pages: write`
- `id-token: write`

## Required Secrets and Variables

### Secrets
- `GH_PAT` (reads approved private repositories, required if there are any; permissions, expiry and renewal: [Create the tokens](../README.md#3-create-the-tokens))
- `IMPLPLAN_EXCLUDE_PLANS` (optional, plans that are not published, for example `acme/garden:12,15; acme/kitchen:3`, see [Exclude single plans](../README.md#exclude-single-plans))
- `GITHUB_TOKEN` is provided automatically by GitHub Actions

### Repository Variables (optional)
- `IMPLPLAN_ORG` (defaults to repository owner)
- `IMPLPLAN_TOPIC` (defaults to `impl-plan-viewer`)
- `IMPLPLAN_DISCOVERY_MODE` (`topic` or `org`, defaults to `org`)
- `IMPLPLAN_ALLOW_PRIVATE_REPOS` (private repositories that may appear on the public site, comma-separated `owner/name`, defaults to `JuniMods/JuniMods`)
- `IMPLPLAN_INCLUDE_REPOS` (limits the site to these repositories, defaults to all)
- `IMPLPLAN_EXCLUDE_REPOS` (never published, wins over the other lists)
- `IMPLPLAN_PUBLISH_FREE_TEXT` (`true` publishes the sections Problem / Objective, Current State and Notes; any other value, or none, leaves them out)

After changing `IMPLPLAN_PUBLISH_FREE_TEXT`, start a new run. **Re-run failed jobs** would reuse results that were parsed with the old value.

The site and the workflow logs are public. Read [Public site and private repositories](../README.md#public-site-and-private-repositories) before changing these lists.

## Build-and-Deploy Trigger Matrix

`build-and-deploy.yml` runs on:

1. **Push to `main`** when files change in:
   - `plan-viewer/**`
   - `scripts/**`
   - `.nvmrc`
   - `.github/workflows/build-and-deploy.yml`

2. **Repository dispatch** with types:
   - `plans_updated`
   - `manual_rebuild`

3. **Schedule**, daily at 04:23 UTC. It picks up missed notifications and repeats a failed run.

4. **Manual workflow dispatch** (no inputs)

GitHub disables the schedule of a public repository after 60 days without repository activity. The weekly schedule in `notify-plan-viewer.yml` therefore also triggers a rebuild from each source repository.

Every run rebuilds the site from all discovered repositories. There is no single-repository rebuild, because it would remove all other repositories from the site.

## Triggering Rebuilds

### A) From source repositories (automatic)

Copy `notify-plan-viewer.yml` into the source repository, see [Connect a Source Repository](../README.md#-connect-a-source-repository). It sends `repository_dispatch` when `implementation-plans/**` changes on the default branch, whatever that branch is called. Its run fails if GitHub rejects the event, for example because `PLAN_VIEWER_TOKEN` has expired. The same call by hand:

```bash
curl --fail-with-body -X POST \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer <PLAN_VIEWER_TOKEN>" \
  https://api.github.com/repos/JuniMods/ImplPlanViewer/dispatches \
  -d '{"event_type":"plans_updated","client_payload":{"repository":"owner/repo"}}'
```

### B) Manual rebuild workflow

Run **Manual Rebuild** (`manual-rebuild.yml`) from the Actions UI. It dispatches `build-and-deploy.yml`.

### C) Direct manual build-and-deploy run

Run **Build and Deploy** directly via Actions UI.

## Pipeline Stages (build-and-deploy)

1. **Discover Repositories**
   - Runs `scripts/discover-repositories.js`
   - Publishes `discovery.json` artifact

2. **Fetch & Parse Plans** (matrix per repository)
   - Runs `scripts/fetch-plans.js`, which also reads the dates of the first and last commit of each plan
   - Runs `scripts/parse-plans.js`, which uses the parser of the app in `plan-viewer/src/utils/parsers/`
   - Drops the sections Problem / Objective, Current State and Notes, also as sub-headings, unless `PUBLISH_FREE_TEXT` is `true`. Artifacts, logs and all later steps therefore never contain them.
   - Does not run `npm ci`: Node loads the TypeScript files directly. They must therefore have no dependencies, import each other with the `.ts` extension and use only syntax that Node can strip.
   - Publishes `parsed-<repo-id>` artifacts, each with a file of the same name. The names must stay unique, because the next job downloads all of them into one folder.

3. **Build Vue Application**
   - Runs `scripts/collect-parsed-results.js` to build `manifest-input.json`
   - Runs `scripts/generate-manifests.js`, which also writes the run summary
   - Runs `scripts/validate-manifests.js`
   - Installs `plan-viewer` dependencies and builds app
   - Uploads Pages artifact from `plan-viewer/dist`

4. **Deploy to GitHub Pages**
   - Uses `actions/deploy-pages`
   - Publishes to the `github-pages` environment

## Failed Repositories and Warnings

If plans of a single repository cannot be loaded, its matrix job fails and the site is published with the other repositories. The run as a whole is still marked as failed, so GitHub notifies its actor. **Re-run failed jobs** repeats only the failed repositories and publishes again.

Re-run only the latest run, because an older one would publish its older plans. The intermediate results are kept for one day. After that, **Re-run failed jobs** fails without publishing, so start a new run of **Build and Deploy** instead.

A site without any plans is never published, whatever the reason. The run fails and the previous site stays online. To take the site offline on purpose, unpublish it under **Settings → Pages**.

A single repository without plan files is published with 0 plans and a warning. Only files directly in `implementation-plans/` are read, and the warning names any subfolders.

The run summary lists, for every repository, how many plan files were found, loaded and published, with all errors and warnings. An error means that a plan is missing on the site, a warning that it is shown with gaps. The site shows the same messages: failed repositories and missing plans above the list, warnings about a plan on its page.

Messages about free text that is left out are neither part of the results nor of the site. Only the summary of the job that parses the plans contains them.

The first error while reading commit dates ends it for that repository. The plans are published, but the remaining ones have no dates. Commits before a file was renamed do not count.

The contract between pipeline and app is defined in `plan-viewer/src/types/` and checked field by field in `plan-viewer/src/utils/validators/`, by the pipeline as well as by the app. The pipeline stops at invalid manifests. The app leaves out single invalid entries, names them with file and field, and treats a repository without a file as failed. Increase `MANIFEST_VERSION` when it changes in an incompatible way.

The manifests contain the same information in optional fields:

| File | Field | Meaning |
|------|-------|---------|
| `repositories.json`, per repository | `loadStatus: "failed"` | Plans could not be loaded, `planCount` is 0. Missing if the repository was loaded. |
| `<owner>-<name>-<id>-plans.json` | `loadStatus: "failed"` | Same as above, `plans` is empty. |
| `<owner>-<name>-<id>-plans.json`, per plan | `freeTextWithheld: true` | `objective`, `objectiveExcerpt`, `currentState` and `notes` are empty on purpose. Missing if they are published. |
| `<owner>-<name>-<id>-plans.json` | `validation: { errors: string[], warnings: string[] }` | Messages for this repository, usually `<path>: <message>`. Missing if there are none. |

## Excluded Plans

`scripts/fetch-plans.js` drops the plans listed in `IMPLPLAN_EXCLUDE_PLANS` before it loads any content. Logs, artifacts, the run summary and the manifests neither name nor count them.

- After changing the secret, start a new run of **Build and Deploy**. Do not use **Re-run failed jobs**: it reuses the results of the other repositories. If one of them still contains a plan that is now excluded, **Build Vue Application** fails and nothing is published. This check cannot help if only **Deploy to GitHub Pages** is repeated, because that publishes the site as it was built before the change.
- When the new run has succeeded, delete all earlier runs of **Build and Deploy**. Deleting only their artifacts is not enough:
  - The artifacts expire after one day, but the run summaries, annotations and logs stay public much longer. They contain the number of plans and the path of every plan with an error or warning. Compared with a newer run, they also show how many plans are missing.
  - **Re-run all jobs** uses the workflow and scripts of the original commit and loads all plans again. A run from before `IMPLPLAN_EXCLUDE_PLANS` was supported would publish every plan.
- The log shows whether the secret is set, because GitHub prints `***` for a secret with a value and nothing for a missing one. It does not show the value.
- An invalid value fails the fetch jobs and **Build Vue Application**, so nothing is published. The message does not show the value.
- If a repository has no other plans, it is published with 0 plans and the usual warning. If no plans remain on the whole site, the run fails and the previous site stays online, including plans that are now excluded. Unpublish it under **Settings → Pages** in that case.

## GitHub API Limits

- A request times out after 30 seconds. Network errors and 5xx responses are repeated twice.
- If GitHub reports a rate limit, the scripts wait as long as `Retry-After` or `X-RateLimit-Reset` asks, but at most 2 minutes per attempt. If the limit lifts later than that, the job fails and the next run tries again.
- Every run loads everything again: one request per repository for discovery, then one per repository and two per plan file (content and commits, one more for every 100 commits). One repository with 40 plans needs about 83 requests, and a personal access token has 5,000 per hour.
- There is deliberately no cache for repository lists or plan contents, and there are no conditional requests (ETag). Add them only when run time or the API limit requires it.
- The pipeline supports up to 256 repositories, the limit for matrix jobs. The `topic` mode supports up to 1,000 search results. Discovery fails with a message beyond that.

## Maintenance

- Actions are pinned to commit SHAs with the version as a comment. Dependabot (`.github/dependabot.yml`) proposes updates for actions and npm packages every week.
- There is no separate monitoring workflow. GitHub notifies about failed runs, the daily schedule repeats them, and every job has a time limit.

## Failure/Edge-Case Notes

- Discovery fails instead of publishing an incomplete site if a GitHub request fails, the organization is not found, an approved private repository is not accessible, or no repository with plans is found. The previously published site stays online.
- Private repositories that are not approved are skipped. The log says so without naming them.
- If manifest validation fails, deployment stops before Pages upload.
- Repository visibility/token scope issues usually surface during discover/fetch steps.

## Quick Verification Checklist

After changing workflows or scripts:

1. Trigger `build-and-deploy.yml` with `workflow_dispatch`.
2. Verify all jobs complete successfully.
3. Confirm Pages environment URL is produced in deploy job output.
4. Open the deployed site and verify repository list + plan detail pages render.
