# Phase 4 — Contract, statements, warehouse
Baseline 50fa5e6e02653c70fdb9926278aa6fb3cd9029ba; Phase 3 development completed, CI 217 green, practical exceptions retained separately. User approved Phase 4 and deferring checklist/permit development to final feature phase 7 (release/acceptance phase 8). No changes to main, checklist/permit source, CAD security or user files.

## 4A first delivery — isolated contract pilot
- Existing contract app includes dashboard, alerts, seven-stage wizard, registry, statements, inquiries, contractor records, settings and local Word/XLSX builders. Its original executable supplies shared-folder server APIs.
- Existing warehouse has materials, orders, arrivals, usage and balance. Reuse the existing modules; warehouse is not activated in this first change.
- Entry and all 21 direct local assets are pinned and allowlisted. Network and shared-folder APIs are blocked. Local fallback can show legacy demo records; visibly labelled trial data, not a production ledger. No automatic migration or real data entry.
- Screen-only adapter consumes the central tokens, selected font and central light/dark. Original tabs and fields preserved; horizontal secondary navigation avoids a duplicate sidebar. Paper preview colors remain distinct. Original contractual calculations and output layouts unchanged.
- Shared-folder persistence, attachments, official server workbook, local save failure semantics and reconciliation remain open. Do not claim EXE feature parity. Do not replace a shared ledger with browser data silently.
- Next: verify Electron and source regression; design isolated data and attachment adapter, audit revisions and backups, then shared project/item identity and takeoff/statement linkage. No duplicate Phase 3 Work tests.

## 4A.2 — local archive and actual UI evidence
- Central, isolated archive for existing contract, statement and inquiry records: native multi-file selection; allowlisted PDF/images with signature and 20 MiB checks; separate record scopes; atomic file+metadata publication; duplicate names never overwrite; explicit export copy and soft deletion. No original file, legacy attachment metadata or shared-folder server is modified. Local attachment lists are accessed from the new `مدارک محلی` action, not the original server-only attachment panels. Retained deleted copies have no restore UI yet. No automatic migration or multi-user claims.
- Actual Electron screenshot artifacts are captured by the contract integration test for both themes, existing screens and the local archive; never generate substitute mockups. Source fixtures only. The ledger is still the legacy local pilot; shared persistence, original server attachments and project linkage remain open.
