# Administration and moderation dashboards

The staff home panels use the existing authorized `review_hub_list` RPC. Current database definitions, reviewer eligibility checks, execute grants and relevant RLS were inspected before implementation. There are no database migrations, new permissions or dependencies. The owner dashboard and its reports remain separate.

## Scope and definitions

Administrators see four cards: global non-withdrawn inventory, available unassigned work, their own assignments and orphaned active reviews needing reassignment. Charts show the global review-status distribution and the statuses of the administrator's own assignments. The global chart explicitly requests the complete administrative list (`reassign`, `onlyOrphaned: false`), which includes placements without assignments; it must not be confused with the orphan-alert queue.

Moderators see their assigned total, available unassigned work, assigned pending reviews and assigned reviews in progress. Their charts show the distribution of actionable queues and all statuses of their own assignments. This panel makes no requests to administrative queues, even when an administrator selects their moderator panel.

All totals and distributions exclude withdrawn placements. Unassigned work follows the existing database rule: pending, no reviewer and owned by someone else. Orphan alerts include pending/in-review placements whose current reviewer is no longer eligible. Completed reviews remain in personal assignments; assignment counts are not decision authorship, throughput or productivity statistics.

Counts come from RPC `total`, never preview lengths or the API's default row limit. The panel requests six small queue responses for moderation or twelve for administration. It does not download the entire inventory. Each response is internally consistent, but multiple responses are not a single transactional snapshot; refresh to reconcile concurrent changes. If traffic/inventory volume warrants it, an audited aggregate RPC is a separate optimization.

## Actions and navigation

- Cards and chart legends open the corresponding Review Hub tab, status and orphan-filter configuration. All numeric chart information has a text alternative; empty charts show zeros without invented percentages.
- Up to five personal pending/in-progress tasks and five available placements are shown. Administration also previews up to five orphaned tasks. Previews follow placement creation time, oldest first; this is not submission or assignment age.
- Personal tasks reuse `ReviewPlacementDialog`. Available tasks reuse `ReviewAssignmentDialog` and require explicit claim confirmation before opening the review. Administrative orphan tasks reuse the existing reassignment dialog with reviewer selection and a required reason.
- Decisions, assignments, reassignment reasons, stale revisions and audit events remain enforced by the existing database workflow. No direct moderation writes are introduced.
- Review Hub accepts validated `status`, `search` and `only_orphaned` URL parameters. Administrative queues remain restricted. Invalid known filters render an explicit error; unknown parameters cannot override the current reviewer. Changing tabs clears URL presets; empty-result reset also removes presets. Ordinary existing filters still work.

Loading, refresh, failure/retry and empty states are localized in Spanish and English. Requests are aborted and late results ignored on user/role changes. A global-distribution failure leaves successful personal queues available, while failed core totals show dashes instead of fabricated zeros. Profile activity and role are checked in the UI; the database independently checks current staff eligibility on every RPC.

## Verification and limits

`pnpm check:i18n`, `pnpm lint`, `pnpm test`, `pnpm build`.

`tests/staff-dashboard.test.mjs` verifies authoritative totals beyond preview limits, personal/global scope, no moderator administrative calls, orphan-filter semantics, failure isolation, zeros, cancellation and invalid links. Browser checks use a simulated Supabase backend and cover both roles, role switching, exact links and reload, existing claim/decision dialogs, bilingual rendering, mobile width and error states. These fixtures do not write production data.

Read-only queries also verified existing active-admin RPC responses and matched the approved global count against `placements`. The database had no active moderator-only account available for a separate live moderator check; that role is covered with browser fixtures and inspected RPC permission checks. A signed-in review with real moderator data remains a useful acceptance check. The build retains its existing large-bundle warning.
