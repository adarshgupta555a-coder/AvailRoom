# Rules and Conventions

## Documentation and development
- Write concise, structured, unambiguous specifications in English; preserve confirmed product terminology.
- Treat the latest explicit answer as authoritative when it directly revises an earlier answer (Q15=C, Q44=B).
- Distinguish confirmed requirements, proposed implementation and open decisions.
- Do not assume a technology stack, vendor, pricing or unconfirmed behavior.
- MVP first; additions after launch require feedback and scope review.
- UI must be mobile-first and responsive; English/Hindi/Gujarati; DD/MM/YYYY; INR. IST is stated in the consolidated blueprint.

## Access and record integrity
- Isolate each owner's data; tenants access only their own authorized information.
- Only the owner manages their property business; no manager/staff accounts.
- Platform Admin controls owner activation, suspension, reactivation and deletion; full owner-record access.
- Owner controls tenant login activation/deactivation and sets tenant password; no tenant password self-service.
- Deactivate tenant login on checkout; retain tenant, transfer and payment history.
- Keep historical invoices unchanged when rent changes; apply new rent from the effective date.
- Prevent duplicate monthly bills, including manual generation.
- Calculate partial-payment balances automatically; do not apply late fines or discounts.
- Do not delete excess properties/rooms after plan downgrade; restrict them to read-only.
- Security baseline proposed for implementation: server-side authorization, password hashing, private file storage, audited admin access and exact monetary arithmetic. These are engineering safeguards, not separately voted features.

## Explicit exclusions
- No manager or staff login, dedicated maintenance-task management, property ownership document upload or dedicated tenant agreement management.
- No late-fee or discount module, room-specific electricity rates or meter-photo requirement.
- No tenant access to property/room photos or deposit deduction/refund details.
- No tenant self-service password change.
- No email, SMS or WhatsApp business notifications in MVP; in-app owner notifications only.
- No support-ticket system or help guides in MVP.
- No automatic subscription payment/upgrade in MVP; Admin manually verifies payments.
- Do not assume automatic backups or cancellation retention are finalized; production recovery safeguards must be specified separately.
