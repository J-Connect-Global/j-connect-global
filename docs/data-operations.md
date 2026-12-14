# Data Operations

This repository publishes a static GitHub Pages site. Generated HTML and JSON are committed so production can deploy without a runtime build step.

## Source Of Truth

- Editorial articles: `content/living/*.md`, `content/events/*.md`, `content/learn-german/*.md`, plus the matching `content/registry/*.json` files.
- Generated article HTML, hub grids, Home article cards, crawler-first Jobs/Community list snapshots, `sitemap.xml`, and `assets/data/search-index.json`: output from `node scripts/build-content.mjs`.
- Shared Japanese header/footer, canonical social metadata, robots normalization, and registry page JSON-LD: output from `node scripts/apply-layout.mjs`.
- Jobs: source spreadsheet or GAS -> scheduled/manual sync -> sanitized `assets/data/jobs/jobs.json` -> Home/list/detail UI.
- Community: source spreadsheet or GAS -> scheduled/manual sync -> sanitized `assets/data/community/posts.json` -> Home/list/detail UI.
- Directory data for Eat, Shopping, and Medical: source spreadsheet or GAS -> scheduled/manual sync -> sanitized same-origin JSON under `assets/data/{eat,shopping,medical}` -> directory UI.
- Editorial images: committed under `/assets/img/...` or `/assets/images/...`.
- User-submitted Community images: Drive thumbnail URLs only; do not move them into editorial image folders.

## Update Flow

1. Update the source content or data source.
2. Run `npm run build`.
3. Run `npm run validate`.
4. Before opening a PR, run `npm run validate:all` to include browser smoke tests.
5. Confirm `git diff` only contains intended source and generated output changes.
6. Commit both source changes and generated files.
7. Open a PR against `main`.
8. After merge, confirm GitHub Pages deployed the latest `main`.
9. Run the manual production parity check if production drift is suspected.

## Rules

- Do not hand-edit generated article pages unless the exception is documented in the PR.
- Do not add claims about an employer, legal details, operators, VAT IDs, or addresses that are not present in the source data.
- Do not add `JobPosting` schema until a listing source has complete employer and application data.
- Do not add `Event` schema for uncertain or recurring event-guide pages without a real ISO `startDate`.
- Keep generated static JSON as the only public display source for Jobs and Community. GAS remains available to sync, form submission, and private management workflows only.
- Configure the unified Apps Script source with `MASTER_SPREADSHEET_ID` as the recommended Script Property. `COMMUNITY_SPREADSHEET_ID` is supported only as a legacy fallback; the active spreadsheet is used only when both trimmed property values are empty.
- The scheduled public-data workflow resolves the Master GAS deployment from `assets/js/data-sources.js` and uses that one endpoint for Community and Jobs. Dataset-specific endpoint secrets are intentionally unsupported so a legacy deployment cannot override the Master source.
- The scheduled sync never writes to main. It checks freshly fetched main, validates and stages only the seven public JSON and three JA snapshot HTML files, skips unchanged data, and proposes a single stable candidate in a non-main automation branch. An open proposal is not overwritten while it awaits review or CI. The normal protected-main merge and Pages workflow publish the exact merged SHA.
- The five-minute polling schedule is unchanged, but publication now includes reviewer/CI/Pages latency; it is not a five-minute publication SLA. If main advances before proposal, the next run regenerates. If a candidate is stale or rejected, close its PR and let the next run regenerate rather than overwrite main or force-push.
- The workflow's repository-scoped GITHUB_TOKEN requires contents and pull-requests write permissions; repository settings must permit PR creation, and workflow-created PR CI may need explicit approval. Do not approve/merge automatically, grant a protection bypass, or provision credentials without authorization. If creation fails after branch push, preserve the orphan candidate and recover or explicitly dispose of it before retries. Inspect the exact diff and source freshness before recovering an orphan PR. Standard main CI and deployment-manifest verification remain mandatory. See [GitHub token behavior](https://docs.github.com/en/actions/concepts/security/github_token).
- Jobs date display and sorting must use existing fields in this order: `last_modified_at`, `updated_at`, `published_at` / `posted_at`, then `created_at`. Do not copy `created_at` into `published_at`; keep the labels distinct in the UI.
- Jobs and Community initial HTML is generated from the same committed sanitized JSON used by the browser. `scripts/render-public-list-snapshots.mjs` reuses each dataset's existing lifecycle policy, emits normal canonical detail links, keeps the Home Jobs limit at four, and fails before rendering if the public payload contains a forbidden private field.
- Browser JavaScript progressively replaces those snapshots after the same-origin JSON loads. If that request fails, it must retain the generated snapshot instead of replacing useful public content with a loading or error-only state.
- Static seed/guidance cards on other directory surfaces are not public listings. They explain how to evaluate a directory while runtime data loads.
- Keep live production checks manual-only; normal PR validation must not depend on network availability.
- Treat live production parity as a post-merge check after the `Deploy GitHub Pages` workflow finishes for `main`.
- Every Pages artifact includes `/deployment-manifest.json`. After deployment, the workflow reads that file and compares its full SHA with the requested `main` SHA, so a stale Pages artifact fails directly instead of relying on visual markers.

## Jobs publication policy

The Jobs spreadsheet is the source of truth. Every row with exact `status=active` is public unless its explicit expiry date has passed; title, company name, and auxiliary markers never control publication. All other statuses, including `inactive`, `draft`, `pending`, `hidden`, and `deleted`, are non-public. `/germany/ja/` shows at most four Jobs; `/germany/ja/jobs/` shows every active Job.

The browser, sync, and validator never infer a job's status from its company name, title, description, email address, URL, or any other content. Private review fields `contact_name` and `contact_email` are never copied to public JSON. Public application and source destinations must be safe HTTP(S) URLs (or a safe same-origin detail path); email addresses and credential-bearing or management URLs are removed from public output.

Use this final header order:

| Column | Requirement |
| --- | --- |
| `id` | Required; unique when present. |
| `status` | Required; use `active` to publish. |
| `priority` | Optional; lower values win date ties. |
| `company_name` | Required. |
| `position_title` | Required. |
| `employment_type` | Recommended. |
| `city` | Recommended. |
| `salary_min_eur` | Optional numeric value. |
| `salary_max_eur` | Optional numeric value. |
| `summary` | Recommended. |
| `job_details` | Recommended. |
| `requirements` | Recommended. |
| `contact_name` | Private review field; never public. |
| `contact_email` | Private review field; never public. |
| `apply_url` / `application_url` | Optional public HTTP(S) application URL; credential-bearing and management URLs are rejected. |
| `visa_support` | Optional. |
| `updated_at` | Recommended when `published_at` is absent. |
| `published_at` | Recommended when `updated_at` is absent. |
| `expires_at` | Optional display information; publication is controlled only by exact `status=active`. |
| `source_url` | Optional public HTTP(S) source link. |

Run `node scripts/sync-public-data.mjs` followed by `node scripts/validate-jobs.mjs`, then review the generated `assets/data/jobs/jobs.json` before committing.
