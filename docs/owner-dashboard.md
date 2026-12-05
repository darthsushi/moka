# Owner dashboard

The owner home page summarizes the authenticated active owner's inventory. Admin and moderator dashboards keep their existing behavior. Existing owner checks, `get_profile`, explicit `user_id` restrictions and database RLS remain in use. No database migrations, policies or dependencies are added.

## Metrics and charts

- Total placements and faces exclude `owner_status = withdrawn`; withdrawn placements are shown separately.
- Public catalog placements satisfy **active AND approved AND public**. An active owner profile is required to load the summary. Public visibility alone does not imply publication.
- Reviewing combines `pending` and `in_review`; attention combines `rejected` and `suspended`.
- Review bars and the type donut use the same non-withdrawn placement denominator. Numeric labels, accessible buttons and empty states accompany the charts.
- Availability and visibility remain separate dimensions. Each metric or chart link opens the owner's inventory with the corresponding filters.
- The five most recently updated rejected/suspended placements link to their details.
- The five most recently updated saved reports can be opened and exported through the existing report/export services. They remain live filtered views, not historical snapshots.

Summary metadata is read in ascending-ID cursor batches and accumulated without retaining the entire inventory. Pagination continues until an empty batch, including when the API returns fewer rows than requested. Failed, cancelled or invalid reads do not produce partial totals. Report failures do not hide a successful inventory summary. Refresh reloads both sections; requests are cancelled/ignored on unmount or user changes.

This is an on-demand client summary, not a transactional database snapshot or realtime analytics. Concurrent inventory edits can be reflected across different batches; refresh to reconcile. Very large inventories incur additional round trips. If scale requires server aggregation, introduce an audited owner-scoped RPC with its own authorization/RLS tests in a separate change. No revenue, occupancy or trend figures are inferred from inventory: those require actual booking/payment/history data.

## Inventory links

`ownerInventoryPath` and `readOwnerInventoryFilters` support repeated URL parameters for `review_status`, `owner_status`, `visibility` and `type`. Filter dimensions are combined with AND; multiple values within a dimension use the existing inventory semantics. Values must be known enums and review values must match the selected tab. Invalid known filters show an explicit error instead of silently opening broader results. Unknown parameters cannot override the authenticated owner.

Preset filters are active filters and may be saved as reports. Reset returns to the selected tab's ordinary defaults and removes the URL query. Changing tabs clears the query. Saved-report configuration and existing report reset behavior are unchanged.

## Validation

`pnpm check:i18n`, `pnpm lint`, `pnpm test`, `pnpm build`.

`tests/owner-dashboard.test.mjs` covers metric partitions, withdrawn exclusion, public eligibility, more than 1,000 rows under API caps, empty/failing/cancelled reads, cursor integrity, exact links and invalid scopes. Browser verification with a mocked Supabase backend covers rendering, owner scope, interactive links, report viewing/Excel, mobile width, empty/error/retry states and the unchanged staff dashboard. Live database read-only inspection informed the implementation; browser fixtures are not proof of production data totals.
