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

## 4A UI refinement (user-directed)
- Restore right-hand vertical secondary rail (218px / 64px compact) matching correspondence and central shell; icon-only collapsed mode, accessible labels, persisted local preference. Remove company branding only from application chrome; official document logos and original settings unchanged.
- Contract opens automatically in central workspace; existing global shell Back now delegates to contract archive, native modal, wizard previous step, statement list and prior section; returns control to shell at home. Unsaved wizard exit requires confirmation. No duplicate global button.
- Keep pilot disclaimer within work area. Contract screenshots now include collapsed navigation; run the contract-specific test before unrelated legacy integration to surface contract evidence even when another module fails. CI 219 Windows failed at correspondence metadata timeout, not at contract-specific test (not reached).

## Global UI policy and P0 follow-up (2026-12-16)
- Minimum meaningful text; remove duplicate subtitles, use concise controls/tooltips, wrap content within cards, preserve labels, engineering units, warnings and document text. No fabricated screenshots. Verify light/dark and compact mode with real Electron capture after each UI change.
- Guard dirty contract wizard navigation with stay/save/discard; use persisted draft verification. Local attachments require an explicit record, or a bound record when opened from details. CAD grid highlights numeric-looking text and permits per-cell conversion; zero-prefixed IDs retained unless explicitly converted. AutoCAD cancellation messaging only; no LISP changes.
- Performance benchmark and real CAD/Office acceptance remain open; no claims of real-device acceptance.

## P1 — continuation performance
- Cache small derived work status by source file identity, size and nanosecond change timestamps; detect replacement/deletion; re-read only modified source and retain matching workbook digests rather than library contents. No library read for an empty current workbook. Cold starts still parse relevant sources. Do not refresh hidden dashboard/takeoff pages on favorite changes. A late response is ignored if its dashboard was removed or left.
- Synthetic before/after benchmark runs in CI; no Windows desktop latency claims before results. No visible UI redesign in this maintenance change.
- Deferred practical acceptance (batch for Work only after user authorization): real CAD numeric/text import and identifier preservation, cancellation/settling and reconnect, ATT Maker mixed real beam selection (longitudinal only), Word/Excel Save As and final metadata/archive parity. Include Windows local UI review of contract dirty navigation, record-bound archive and actual central Back. CI 221 Ubuntu passed; Windows stopped at Electron download HTTP 504, not a product assertion. Keep Phase 4 shared-folder persistence and project linkage open.
