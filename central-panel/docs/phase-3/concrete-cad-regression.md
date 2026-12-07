# Phase 3 — concrete and CAD regression baseline
Baseline: d7b77b8052dc190837ce869e16327f323e952711. Scope: approved regression work; no legacy source, UI, IPC or CAD command changes.

## Executed
Five test groups were evaluated against the actual legacy app.js in an isolated JavaScript runtime with mocked localStorage/window and initialization removed. 9 formwork, 6 visible-surface, 18 volume, 3 post-structure model examples, and a synthetic CAD export fixture passed. These are baseline arithmetic examples, not certification of exact takeoff geometry. The equivalent Node tests are in tests/concrete-regression.test.js.

## Confirmed by source inspection / reproduced
- Central panel concrete-pilot.cjs returns PILOT_DISABLED for CAD connect/test; status and read return null. No actual AutoCAD connection was attempted.
- MetreCAD.lsp selects line/curve, dimension and insert types; HATCH extraction exists but HATCH is not in the normal filter. Closed old POLYLINE, ELLIPSE and SPLINE area is not extracted. The existing export uses fixed TEMP file names.
- parseCad extracts area, but applySum adds length only and writes it into a. No conversion from CAD drawing units or dedicated net-area workflow is visible there. No entity handle is exported for identity/deduplication. Angular dimensions may be treated as lengths. These are acceptance blockers, not patched in this regression commit.
- Negative count reproduces a negative concrete total (2×3×4 with count -1 -> -24 m³). Legacy visible-surface modes 3/4 assume equal face widths; opening formwork uses width×height×faces, not reveal perimeter×depth. Exact geometry needs explicit input semantics, not a silent reinterpretation of old projects.

## Pending real Windows acceptance (disposable DWG only)
1. Verify AutoCAD version, active drawing and units; connect without disabling SECURELOAD or modifying the original drawing.
2. Rectangle 4×3 m: area 12 m², perimeter 14 m. Repeat equivalent 4000×3000 mm: same converted results.
3. Closed circle radius 1 m: area π m². Open polyline: no area; closed old POLYLINE/ellipse and HATCH with holes: valid supported area or explicit rejection.
4. Outer 5×4 m with inner 2×1 m opening: net 18 m²; overlapping/duplicate outlines must not be silently double-counted. An angular dimension must not be summed as a length.
5. Cancel and empty selection, stale output, two simultaneous requests, wrong drawing, busy/closed AutoCAD: no stale import or project mutation.
6. Verify read-only extraction, explicit user approval before applying quantities, preservation of previous values on cancellation, saved project round-trip, print/export and UI light/dark on all pilots.
7. Run npm ci, npm test, npm run build with Node >=22.12.0; run actual Windows Electron/AutoCAD tests. None were executed in this isolated runtime. No claim of completed regression or secure integration.
