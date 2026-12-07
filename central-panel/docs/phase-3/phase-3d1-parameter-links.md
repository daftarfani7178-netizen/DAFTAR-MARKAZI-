# Phase 3D-1 — geometry parameter linkage (partial)
Baseline rebar ASAR is unchanged. After the verified pilot loads, the adapter links explicit edits of dowel length (cm -> m) in isolated, combined and raft foundations, and stirrup/pin spacing (cm) in strip, tie, two-way waffle and one-way waffle to the corresponding original rows. Custom renamed rows are not touched; manually editing a row remains possible. Saved projects are not silently rewritten; changing the geometry input deliberately updates its linked row.
Actual legacy renderer computation exercised without UI, 100 m², zero waste, default lap configuration:
- foundIsolated: 325.926 -> 651.852 kg for the affected row only (input doubled length or halved spacing).
- foundCombined: 316.049 -> 632.099 kg for the affected row only (input doubled length or halved spacing).
- foundRaft: 43.457 -> 86.914 kg for the affected row only (input doubled length or halved spacing).
- foundStrip: 823.045 -> 1646.091 kg for the affected row only (input doubled length or halved spacing).
- foundTie: 1080.247 -> 2160.494 kg for the affected row only (input doubled length or halved spacing).
- waffle: 215.054 -> 430.108 kg for the affected row only (input doubled length or halved spacing).
- waffleOne: 107.527 -> 215.054 kg for the affected row only (input doubled length or halved spacing).
All 20 models also checked for no change on unrelated parameter. Full Electron event/UI and persistence tests pending. Raft-beam direction/overlap, concrete geometry, model materials, BBS and shared geometry remain pending. These are quick-estimate corrections, not structural design.
