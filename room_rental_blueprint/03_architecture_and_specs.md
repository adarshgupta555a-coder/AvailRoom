# Architecture and Product Specifications

Status: functional requirements confirmed by discovery answers; technical implementation is not frozen. See 05_low_level_design.md for a proposed LLD.

## Identity and subscriptions
- Owner registration: name, mobile and password; remaining details after approval (Q23). Owner login: email/password (Q24). Resolve email bootstrap before implementation.
- Admin account actions: activate, suspend, reactivate, delete; full owner-record access (Q19, Q64).
- Free: 1 property/20 rooms; Paid: multiple properties/unlimited rooms (Q8, Q21).
- Admin verifies subscription payments and manually upgrades plans (Q20); monthly/yearly duration (Q65), 30-day trial (Q66).
- Expiry grace period followed by Free downgrade; over-limit records read-only (Q22).

## Properties and rooms
- Property: name, city, address, optional photos, property-level electricity rate and optional fixed electricity charge.
- Room: room number, floor, monthly rent, AC/non-AC, attached bathroom, furnished/unfurnished, occupancy status (Q11); optional photos (Q56).
- Manual and automatic room creation (Q25).
- Property and room photos visible only to Owner and Admin (Q57).
- No property document upload (Q58).

## Tenants
- Name, mobile, optional email, room, monthly rent, joining date, security deposit (Q12).
- Optional tenant documents (Q31); no dedicated agreement module (Q61). Exact allowed document types need reconciliation.
- Room transfer: release old room, occupy new room, retain transfer history (Q30).
- Checkout: leaving date, final rent, deposit settlement, historical record, room vacancy (Q14/Q15).
- Final rent: owner chooses full month, per-day or manual settlement; metered electricity uses actual closing reading (Q38).
- Owner sets tenant password (Q48); optional login, manual activation/deactivation and automatic deactivation at checkout (Q49).

## Rent and utility billing
- Automatic monthly rent (Q13); fixed due date or joining-date-based due date (Q26).
- Rent revision with effective date; preserve past invoices (Q29).
- Electricity optional, with fixed monthly charge, meter calculation or manual amount (Q33).
- Meter: previous reading auto-filled from prior reading, current reading entered by owner, units and charge calculated (Q37).
- Electricity per-unit rate is property-level, not room-specific (Q42); optional fixed charge and monthly adjustment (Q43).
- Water optional; no water bill when amount is zero (Q34). Calculation method not expressly selected.
- Monthly PDF invoices: rent, electricity, water, previous pending balance, received amount and remaining balance (Q35/Q36).
- Automatic and manual bill generation; no duplicate monthly bill (Q39 and consolidated blueprint).
- No late fines (Q27); no discounts (Q45). Utility fixed-charge adjustment remains permitted (Q43).

## Payments and deposits
- Partial payment supported; automatic received and outstanding amount (Q28).
- Payment fields: amount, date, method (Cash/UPI/Bank Transfer/Other), optional reference ID (Q32).
- Manual and automatic PDF receipts for confirmed payments (Q17).
- Deposit settlement: received amount, deductions, reason, refundable amount, refund date/status (Q15=C).

## Expenses, reports and notifications
- Expense category, amount, date, description (Q59); maintenance recorded as expense only (Q60).
- Monthly income, expenses, net profit/loss (Q62).
- Dashboard: properties, rooms, occupied/vacant, expected/received/pending rent, monthly collection, payment and deposit summaries (Q16).
- Utility reports: separate rent/electricity/water collections; room/tenant breakdown, Paid/Pending/Overdue, monthly comparison and Excel/PDF export (Q41).
- Excel and PDF exports (Q18/Q63): tenant list, rooms, rent, payments, deposits and utility/financial reports per consolidated blueprint.
- In-app bell and history (Q51); events: rent due/overdue, payment received, tenant checkout, room transfer, new tenant (Q52).

## Tenant portal
- Q47=B confirms rent, electricity, water when applicable and payment history; no room details.
- Q44=B supersedes C: electricity units consumed and final amount only.
- Q40=C previously confirms due dates, pending balance and PDF bill download; Q46=B confirms total deposit only. Q47=B later conflicts with those additional entitlements; exact portal access must be resolved.
- No property/room photos, deposit deductions/refund details or tenant password self-service.

## Presentation and support
- Mobile-first responsive design (Q53); English/Hindi/Gujarati (Q54); INR/DD/MM/YYYY (Q55).
- Contact Us and FAQ (Q67).
- MVP-first release strategy (Q68).

## Technical baseline
- No finalized programming language, framework, database engine, API paths, hosting provider or authentication protocol is evidenced in Q8–68.
- The earlier blueprint proposed a relational model. It is not an approved physical schema or API contract.
