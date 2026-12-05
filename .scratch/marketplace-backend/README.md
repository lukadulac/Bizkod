# Marketplace backend: tickets

**Status:** all done (01–20).

Plan and rules: [spec 0003](../../docs/specs/0003-marketplace-api-build-plan.md) (how the work is split) and [spec 0002](../../docs/specs/0002-marketplace.md) (business rules).

| Time | Dev A (supply side) | Dev B (demand side) |
|---|---|---|
| Start | **01** Foundation | **02** Refuse deactivated users (reviews 01) |
| After 01 | **05** File uploads | **03** Locations and categories |
| | **06** Profiles | **04** Cards and charge core |
| | **07** Service drafts | **12** Reserve and booking views |
| | **08** Slots | **13** Accept, decline, pay, contact (needs 04) |
| | **09** Publish and subscription (needs **04** from B) | **14** Cancel, refunds, earnings |
| | **10** Discovery and favorites | **15** Booking jobs and no-show |
| | **11** Renewal, cleanup, service deactivation | **16** Reviews |
| | | **17** Review photos (needs **05** from A) |
| | | **18** Reports and admin handling |
| | | **19** Deactivate user (needs **11** from A) |
| End | **20** Docs, seed, demo (either) | |

Only three edges cross tracks: 04 → 09, 05 → 17, 11 → 19.

**Rule:** after 01 merges, edit only files inside modules you own (spec 0003, "Ownership"). Shared files and docs are frozen until 20.
