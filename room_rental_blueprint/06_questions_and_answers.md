# Room Rental Management SaaS — Requirements Discovery: Questions and Answers

**Status:** Requirements discovery record; 61 confirmed answers available (Q8–Q68).  
**Coverage:** Q1–Q68 numbering preserved. Q1–Q7 are unavailable in the accessible conversation. Q69–Q70 were not asked in the available discovery session, which explicitly ended at Q68.  
**Purpose:** Preserve the user's actual selections as a source of truth for the project blueprint, HLD, LLD and future AI-assisted development.

## How to read this file

- Questions and selected answer text are normalized for clarity in English; this is not a verbatim transcript of every MCQ option.
- Only the user's selected answers are recorded. Unselected alternatives and assistant recommendations are excluded.
- Q15 and Q44 use the user's latest corrected selections.
- Missing answers and overlapping/conflicting decisions are marked explicitly. Do not infer approval of an implementation detail merely because it appeared in an assistant-generated blueprint.

## A. Initial discovery (Q1–Q7)

| Question | Original question | Selected answer | Status |
|---|---|---|---|
| Q01 | Unavailable | Unknown | Recover original conversation |
| Q02 | Unavailable | Unknown | Recover original conversation |
| Q03 | Unavailable | Unknown | Recover original conversation |
| Q04 | Unavailable | Unknown | Recover original conversation |
| Q05 | Unavailable | Unknown | Recover original conversation |
| Q06 | Unavailable | Unknown | Recover original conversation |
| Q07 | Unavailable | Unknown | Recover original conversation |

## B. Core business and management (Q8–Q21)

### Q08. What is the business/revenue model?
- **Selected answer: C — Free + Paid Subscription Model.**
- Free plan: one property with basic room and tenant management.
- Paid plan: multiple properties and additional management features.
- Exact pricing and additional feature entitlements were not decided. Room limits are confirmed in Q21.
- The original question wording is unavailable; the selected answer and subject are supported by the user's response and the subsequent confirmation.

### Q09. How should owners receive rent and payment reminders?
- **Selected answer: A — Only Dashboard.**
- Show paid, pending, overdue and upcoming due information in the dashboard. No external reminders.
- Q51–Q52 subsequently extend the dashboard with an in-app notification bell, history and selected events.

### Q10. Should owners have manager or staff accounts?
- **Selected answer: A — Only Owner Access.**
- The owner manages properties, rooms and tenants; no manager or caretaker login.
- Reconfirmed by Q50. This does not exclude the separately defined optional tenant portal.

### Q11. What details should be recorded for each room?
- **Selected answer: B — Basic + Facilities.**
- Room number, floor, monthly rent, AC/non-AC, attached bathroom, furnished/unfurnished and occupied/vacant status.
- Optional room photos were added later in Q56.

### Q12. What details should be recorded for each tenant?
- **Selected answer: B — Basic + Rental Details.**
- Tenant name, mobile number, optional email, assigned room, monthly rent, joining date and security deposit.

### Q13. How should monthly rent records be generated?
- **Selected answer: B — Automatic Monthly Rent Generation.**
- The system automatically creates monthly rent due records; the owner records payments.
- Q39 later confirms automatic and manual bill generation.

### Q14. How should a tenant leaving a room be managed?
- **Selected answer: B — Checkout Process.**
- Record leaving date and final rent settlement; preserve tenant and payment history and release the room.
- Deposit settlement is detailed in Q15; final rent options in Q38; login deactivation in Q49.

### Q15. How should security deposits be managed?
- **Selected answer: C — Complete Deposit Settlement.**
- Record deposit received, deductions, deduction reason, final refund amount, refund date and refund paid/pending status.
- This is the user's final corrected selection.

### Q16. Which reports should appear on the owner dashboard?
- **Selected answer: C — Complete Financial Dashboard.**
- Total properties, total rooms, occupied/vacant rooms, expected/received/pending rent, monthly collection, payment history and deposit summary.

### Q17. Should rent receipts be generated?
- **Selected answer: D — Both Manual and Automatic Receipts.**
- Owner can manually generate receipts; the system automatically generates PDF receipts for confirmed payments.

### Q18. Should the owner be able to export records?
- **Selected answer: D — Excel + PDF Export.**
- Export tenant, room and rent records and reports in both formats.

### Q19. Who controls owner account suspension and deletion?
- **Selected answer: A — Admin Full Control.**
- Platform Admin can activate, suspend, reactivate and delete owner accounts.
- Suspension prevents owner login while preserving data. Deletion/retention policy is not finalized.

### Q20. How should a Free Plan owner upgrade to Paid?
- **Selected answer: A — Admin Manually Upgrades the Plan.**
- Admin verifies the subscription payment and manually activates or upgrades the paid subscription.

### Q21. What are the room limits for Free and Paid plans?
- **Selected answer: Free = 20 rooms; Paid = Unlimited rooms.**
- Free: one property, maximum 20 rooms.
- Paid: multiple properties, unlimited rooms.

## C. Subscription, onboarding and rent rules (Q22–Q32)

### Q22. What happens when a paid subscription expires?
- **Selected answer: C — Grace Period.**
- Allow a grace period, then downgrade to the Free Plan. Extra properties and rooms are preserved as read-only rather than deleted.
- Grace period length (7 or 15 days) is not finalized.

### Q23. What information is required during owner registration?
- **Selected answer: D — Minimal Registration + Later Details.**
- Register using name, mobile number and password; complete remaining details after approval.
- Email is needed for the login choice in Q24; the onboarding sequence remains unresolved.

### Q24. How should the owner log in?
- **Selected answer: D — Email + Password.**
- Owner authentication uses email and password.

### Q25. How should the owner add rooms to a property?
- **Selected answer: C — Both Manual and Automatic Room Creation.**
- Add individual rooms manually or automatically generate rooms and room numbers.

### Q26. How should rent due dates be managed?
- **Selected answer: D — Fixed Date or Joining-Date-Based Due Date.**
- The owner can choose either due-date approach.

### Q27. Should late rent payments incur a fine?
- **Selected answer: A — No Late Fine.**
- Use pending/overdue status without charging a penalty.

### Q28. How should partial rent payments be handled?
- **Selected answer: C — Partial Payment with Automatic Balance Calculation.**
- Calculate received and remaining amounts automatically after each partial payment.

### Q29. How should changes to monthly rent be handled?
- **Selected answer: D — Rent Revision with Effective Date.**
- The owner sets an effective date; new rent applies to future applicable records without modifying historical records.

### Q30. How should room transfers be managed?
- **Selected answer: C — Proper Room Transfer.**
- Release the old room, occupy the new room and retain transfer history and tenant payment records.

### Q31. Should tenant documents be uploaded?
- **Selected answer: B — Optional Document Upload.**
- The owner can upload tenant documents when needed; uploads are not mandatory.
- Q61 excludes a dedicated tenant agreement module; permitted document types need clarification.

### Additional requirement between Q31 and Q32 (unnumbered)
- The user explicitly requested room-wise electricity billing and optional water billing.
- This requirement is not a separate numbered MCQ and is not counted as Q69 or Q70.

### Q32. Which details should be captured in payment records?
- **Selected answer: D — Amount, Date, Method and Optional Reference.**
- Record amount, payment date, payment method (Cash, UPI, Bank Transfer, Other) and optional transaction ID/reference number.

## D. Utility billing and invoices (Q33–Q45)

### Q33. How should electricity bills be calculated?
- **Selected answer: D — All Three Methods.**
- Fixed monthly charge, meter-reading-based calculation and manual amount entry.

### Q34. How should water bills be handled?
- **Selected answer: E — Optional Water Bill; Zero if Not Applicable.**
- If no water charge applies, the amount is zero and no separate water bill is generated.
- The user did not select a specific water calculation method for nonzero charges.

### Q35. What format should monthly invoices use?
- **Selected answer: D — PDF Invoice + Tenant Bill History.**
- Generate monthly PDF invoices; when tenant login is active, bill history is available, subject to the access ambiguity noted in Q47.

### Q36. What information should appear on monthly invoices?
- **Selected answer: D — Complete Billing and Payment Breakdown.**
- Include rent, electricity, water, previous pending balance, total, received amount and remaining balance.
- Previous pending balance must not be confused with a new charge; exact ledger design remains technical work.

### Q37. How should electricity meter readings be maintained?
- **Selected answer: C — Automatically Retrieve Previous Reading.**
- Previous reading comes from the last reading; owner enters the current reading; system calculates consumed units and bill.
- No meter-photo feature was selected.

### Q38. How should rent and electricity be calculated for mid-month checkout?
- **Selected answer: D — Owner Chooses Final Rent Method.**
- Full-month rent, per-day rent or manual final settlement; electricity based on actual meter reading for metered billing.
- Non-metered checkout calculation and exact per-day formula are open.

### Q39. When should monthly bills be generated?
- **Selected answer: D — Automatic + Manual Generation.**
- Automatically generate bills and also allow the owner to trigger manual generation.
- Prevent duplicate monthly bills. Exact generation schedule and meter-entry cutoff remain open.

### Q40. What billing information should the tenant see?
- **Selected answer: C — Owner/Tenant Due Details + PDF Download.**
- Owner dashboard and tenant login show due dates and pending amounts; tenant can download a PDF bill.
- Reconcile these permissions with the later Q47 choice before implementation.

### Q41. What utility collection reports should be available?
- **Selected answer: D — Complete Utility Collection Reporting.**
- Separate rent, electricity and water collections; room-wise and tenant-wise details; paid, pending and overdue status; monthly comparisons; Excel/PDF export.

### Q42. Should electricity rates differ across properties?
- **Selected answer: B — Separate Electricity Rate for Each Property.**
- Configure per-unit rates by property; no room-specific custom unit rates.
- This does not remove the room-level fixed/manual billing methods confirmed in Q33.

### Q43. How should additional electricity charges be handled?
- **Selected answer: C — Optional Fixed Charge + Monthly Adjustment.**
- Configure an optional property-level fixed charge and allow monthly adjustments.

### Q44. How much electricity bill detail should the tenant see?
- **Selected answer: B — Units Consumed + Final Amount.**
- Display consumed units and final electricity amount only; detailed meter readings/rate/fixed-charge breakdown is not included in tenant view.
- This is the user's final corrected selection.

### Q45. Should owners be able to offer discounts or adjustments on rent and utilities?
- **Selected answer: A — No Discount Option.**
- No general rent/utility discount module. The specific electricity adjustment approved in Q43 remains available; the checkout settlement choices in Q38 remain available.

## E. Tenant access, dashboard and property settings (Q46–Q58)

### Q46. What security deposit information should the tenant see?
- **Selected answer: B — Total Security Deposit Amount Only.**
- Deposit deductions and refund details remain owner-only.
- Reconcile tenant access to the total deposit with the later Q47 choice.

### Q47. Which information should be accessible in the tenant login?
- **Selected answer: B — Rent, Electricity, Water and Payment History.**
- Show rent, electricity bills, applicable water bills and payment history.
- The selected option does not include the expanded access option containing room details, due dates, PDF invoices and deposit amount. Q35, Q40 and Q46 explicitly approved some of those items earlier. Final access matrix requires reconciliation; do not silently discard either decision.

### Q48. How should tenant passwords be managed?
- **Selected answer: A — Owner Sets the Password.**
- The owner sets the tenant password; the tenant cannot change it independently.
- Secure credential handling and recovery flow remain to be designed.

### Q49. When can tenant login be activated or deactivated?
- **Selected answer: D — Manual Control + Automatic Checkout Deactivation.**
- Owner can activate/deactivate tenant login at any time; checkout automatically deactivates it.

### Q50. Should multiple users or staff accounts be supported for an owner?
- **Selected answer: A — Owner Only.**
- No manager or staff accounts. Reconfirms Q10.

### Q51. How should owner dashboard notifications work?
- **Selected answer: C — Dashboard + Notification Bell + History.**
- In-app notification bell and notification history; no external notification channels in MVP.

### Q52. Which activities should trigger owner notifications?
- **Selected answer: C — Rent, Payment and Tenant Activities.**
- Rent due, overdue rent, payment received, tenant checkout, room transfer and new tenant added.
- Subscription expiry, deposit refund pending and electricity pending notifications were not selected.

### Q53. What should the owner dashboard design be like?
- **Selected answer: D — Mobile-First Responsive Dashboard.**
- Support mobile and desktop layouts; tablet responsiveness is included in the subsequent confirmation.

### Q54. Which application languages are required?
- **Selected answer: D — English + Hindi + Gujarati.**
- Provide a language switcher for all three languages.

### Q55. What date and currency format should be used?
- **Selected answer: A — Fixed Indian Format.**
- DD/MM/YYYY dates and INR (₹). The subsequent blueprint uses IST; timezone was not a separate selected option.

### Q56. Should property and room photos be supported?
- **Selected answer: B — Optional Property and Room Photos.**
- Owners can upload property and room photos; photos are not mandatory.

### Q57. Who can view property and room photos?
- **Selected answer: D — Owner and Platform Admin Only.**
- Tenants cannot access property or room photos.

### Q58. Should property-related documents be uploaded?
- **Selected answer: A — No Property Document Upload.**
- Do not include property ownership proof or other property-related document uploads. This is separate from optional tenant documents in Q31.

## F. Final MVP and operational decisions (Q59–Q68)

### Q59. Should owners record property expenses?
- **Selected answer: C — Detailed Expense Records.**
- Record category, amount, date and description.

### Q60. Should a separate maintenance management module be included?
- **Selected answer: B — Maintenance Expense Only.**
- Record maintenance costs as expenses; no separate maintenance task workflow.

### Q61. Should tenant agreement management be included?
- **Selected answer: A — No Agreement Module.**
- No dedicated agreement management, agreement PDF upload feature or expiry tracking. The scope of the general optional tenant-document feature from Q31 requires clarification.

### Q62. Should income, expenses and profit/loss be reported?
- **Selected answer: C — Monthly Income, Expenses and Net Profit/Loss.**
- Provide monthly financial summaries; the exact accounting basis is not yet approved.

### Q63. What data backup or export capability should the owner have?
- **Selected answer: B — Excel/PDF Data Export.**
- Owner can export their records in Excel/PDF. Automatic backup and cancellation data retention were not finalized.
- Production backup/restore is a separate engineering decision; exports are not a replacement for recoverable backups.

### Q64. What access should Platform Admin have to owner data?
- **Selected answer: D — Full Access to All Owner Records.**
- Admin can access owner property, tenant and financial records. Audit logging is an engineering recommendation, not a separately selected answer.

### Q65. What paid subscription durations should be offered?
- **Selected answer: C — Monthly and Yearly Plans.**
- Both billing durations are available; prices remain open.

### Q66. Should the Paid Plan include a free trial?
- **Selected answer: D — 30-Day Free Trial.**
- Trial duration is 30 days. Eligibility, start conditions and expiry behavior remain open.

### Q67. What help and support features should be included?
- **Selected answer: B — Contact Us + FAQ.**
- Provide Contact Us and FAQ pages; no dedicated help-guide or support-ticket module.

### Q68. What is the development and launch strategy?
- **Selected answer: B — MVP First, Then Phase 2 Based on Feedback.**
- Launch the MVP first, collect feedback and prioritize subsequent enhancements accordingly.
- This was the explicitly designated final discovery question.

## G. Q69–Q70 numbering check

| Question | Status | Answer |
|---|---|---|
| Q69 | Not asked in the available session | None |
| Q70 | Not asked in the available session | None |

## H. Open issues for the specification and LLD

These are not additional confirmed questionnaire answers.

| Related questions | Unresolved issue |
|---|---|
| Q1–Q7 | Recover missing original questions and selections. |
| Q8, Q21, Q65, Q66 | Confirm prices, entitlements, trial eligibility and expiry behavior. |
| Q22 | Set grace period length, downgrade selection and behavior for read-only records. |
| Q23, Q24, Q48 | Resolve email-based first login, tenant login identifier, credential delivery and recovery. |
| Q31, Q61 | Define allowed optional tenant documents, including whether a rental agreement can appear as a generic document. |
| Q35, Q40, Q46, Q47 | Freeze exact tenant portal access: PDF invoices, due dates, pending balance, total deposit and bill history. |
| Q26, Q29, Q33–Q39 | Define month-end/due-date rules, generation schedule, missing meter readings, initial readings, rate changes, per-day rent formula and non-metered utility checkout. |
| Q34 | Choose nonzero water billing calculation method. |
| Q17, Q28, Q32, Q36, Q62 | Define payment allocation, reversals, overpayments, receipt numbering and accounting/reporting basis. |
| Q10–Q14, Q25, Q30 | Confirm room occupancy capacity, room numbering uniqueness, room transfer scope and billing split. |
| Q19, Q31, Q63, Q64 | Define security safeguards, audit logs, file permissions, retention, deletion, backup and restore. |
| Q68 | Approve technology stack, HLD, physical ERD, APIs, LLD, testing and deployment plan before coding. |

## Completion summary

- Numbered discovery questions in the original sequence: **68**.
- Confirmed selected answers recoverable: **61 (Q8–Q68 inclusive)**.
- Original questions/answers unavailable: **7 (Q1–Q7)**.
- Additional confirmed unnumbered requirement: room-wise electricity and optional water billing.
- Final corrections applied: **Q15 = C; Q44 = B**.
- Q69 and Q70 are not part of the original completed session.
- This file supplements `01_project_overview.md`, `02_rules_and_conventions.md`, `03_architecture_and_specs.md`, `04_status_and_next_steps.md`, `05_low_level_design.md` and `PROJECT_INSTRUCTIONS.txt`. When a conflict exists, use the actual selected answers in this record and resolve the ambiguity before implementing it.
