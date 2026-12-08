# Status and Next Steps

## Completed
- Visible discovery answers Q8–68 reviewed; latest corrections Q15=C and Q44=B applied.
- Product modules, user roles, billing, plan limits and MVP-first approach documented.
- Functional blueprint drafted; no completed UI, code, deployment or test results are evidenced.

## Open decisions and blockers
1. Q1–7 exact answers are not available in the accessible conversation or retrieved prior context. Recover them before declaring the specification complete.
2. Owner registration omits email while login requires email. Decide when and how email is collected and verified before first email login.
3. Reconcile Q47=B with Q40=C and Q46=B: tenant PDF download, due dates, pending balances and deposit visibility. Q35=D also supports bill history.
4. Reconcile general optional tenant documents (Q31) with no agreement management (Q61); specify permitted document types and access.
5. Decide owner and tenant password recovery, tenant login identifier and initial credential delivery.
6. Freeze monthly/yearly prices, trial eligibility/start/end behavior, 7/15-day grace period and Free/Paid feature entitlements.
7. Define downgrade property/room selection and treatment of outstanding bills, payment recording and exports for read-only records.
8. Define bill generation timing versus meter-entry timing; first reading, reset/replacement, missing readings and rate-change rules.
9. Define optional water calculation method, fixed/manual electricity settlement, partial-month rent and mid-cycle rent revision rules.
10. Define payment allocation (including arrears and overpayments), correction/reversal policy, receipt numbering and financial report accounting basis.
11. Confirm room occupancy capacity, room numbering uniqueness, transfer scope and tenant reactivation rules.
12. Define retention, deletion, backups, restoration testing, admin auditing, document limits and private access policy.
13. Select stack, database, hosting, file storage, job scheduler, PDF/Excel tools and deployment strategy.

## Execution sequence
1. Resolve blockers and approve the requirement baseline and proposed LLD.
2. Design responsive Owner, Tenant and Admin screens, public pages and translations.
3. Freeze ERD, migrations, authorization matrix and API contracts.
4. Implement authentication, owner approval, plan controls and ownership isolation.
5. Implement properties, rooms, tenants, transfer and checkout.
6. Implement rent/utility billing, payment allocation, receipts and deposits.
7. Implement expenses, reports, notifications, exports and approved tenant portal.
8. Complete trial/expiry/downgrade automation, Admin workflows and public support pages.
9. Test authorization, financial accuracy, duplicate prevention, concurrency, mobile layouts, localization and recovery; release MVP only after acceptance.
10. Collect feedback; prioritize Phase 2 without assuming unapproved features.
