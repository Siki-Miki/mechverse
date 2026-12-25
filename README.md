# MECHVERSE — Foundation 0.1.0

A dark, responsive engineering workspace foundation built with React, TypeScript, Vite, Tailwind CSS v4, and Lucide icons.

## Requirements
- Node.js 20.19+ or 22.12+
- pnpm (recommended)

## Run locally
```bash
pnpm install
pnpm dev
```
Open the local URL printed by Vite.

## Build for production
```bash
pnpm build
pnpm preview
```

## Included in this foundation
- Responsive dark application shell
- Dashboard and six laboratory entry points
- MechLab — 2D Statics & Equilibrium Workspace (first functional engineering module)
- Create and search projects
- Local browser persistence using localStorage
- Export project data to JSON
- Lightweight English / Arabic (EN / AR) interface with RTL shell support

## MechLab — 2D Statics & Equilibrium Workspace
MechLab combines a force-system resultant calculator with a 2D rigid-body equilibrium solver:

- **Forces** — add, edit and delete forces with magnitude (N or kN), direction angle in degrees (CCW from +x) and application point (x, y in metres).
- **Distributed loads** — add, edit and delete uniform, triangular or trapezoidal line loads in the **Distributed** tab (see below).
- **Supports** — add, edit, move and delete ideal planar supports in the **Supports & moments** tab:
  - **Pin** — two unknown reactions: `Rx`, `Ry`.
  - **Roller** — one unknown reaction `Rn` acting perpendicular to a configurable surface angle. The reaction acts along the surface direction rotated +90° CCW (the outward normal); the surface angle defaults to 0° (horizontal surface).
  - **Fixed** — three unknowns: `Rx`, `Ry` and reaction moment `Mz`.
  Supports receive stable unique IDs and display labels `A`, `B`, `C`, … in order of creation.
- **Applied moments** — add or remove free couples in N·m with a CCW (+) / CW (−) toggle. These enter the equilibrium moment equation directly and are listed in the equilibrium panel.
- **Interactive canvas** — force arrows, distributed-load envelopes with direction arrows, support symbols, calculated reaction arrows (dashed orange shafts) and fixed-support reaction moment arcs (dashed amber). Loads and reactions use distinct colours and line styles. Drag the background to pan, scroll to zoom, drag the selected force's arrow handle to change magnitude/direction, drag its point handle to move the application point, click a distributed load to select it, drag a support to move it, or press **Fit** to frame loads, supports and reactions. Applied free couples are listed in the tools and results panels rather than drawn on the canvas.
- **Resultant panel** — resultant components, magnitude, direction, moment about the origin, line of action, per-force breakdown of `Fx`, `Fy` and `Mz` contributions, and per-load distributed equivalent resultants.
- **Equilibrium panel** — structural classification, rank statistics, per-support reactions and components, fixed-support reaction moments, distributed-load resultant summaries, equilibrium verification (`ΣFx`, `ΣFy`, `ΣMz` against tolerance), solver warnings, readable equations `A·u = b`, step-by-step solution notes, and an assumptions/limitations summary.
- **Example systems** — load equilibrium examples (simply supported beam, cantilever, unstable rollers, indeterminate beam, inclined roller, unstable & unsolvable rollers) or the original force-system examples (three-force, pure couple, concurrent, equilibrium pair, cantilever tip loads) from the example dropdown.
- **Persistence** — forces, supports, applied moments and distributed loads persist separately under versioned localStorage keys; a fresh workspace keeps the original three-force example with no supports or distributed loads, and legacy saved workspaces load with empty distributed loads.

### Distributed loads
- A distributed load acts on a straight segment of the x-axis (`y = 0`) from `x1` to `x2` (`x1 < x2`), with intensity varying linearly from `w1` at `x1` to `w2` at `x2` in `N/m` or `kN/m` (`1 kN/m = 1000 N/m`) and a constant direction angle in degrees CCW from `+x` (default `270°`, downward).
- The shape is derived from the entered intensities rather than stored: **uniform** (`w1 = w2`), **triangular** (one end zero) or **trapezoidal** (both ends non-zero and unequal). Intensities must be non-negative and the total load positive.
- Each load enters the force system and equilibrium equations only through its equivalent resultant:
  - `W = (W1 + W2) / 2 · L`, where `L = x2 − x1`
  - `x̄ = x1 + L · (W1 + 2·W2) / (3 · (W1 + W2))`
  - `Fx = W cos θ`, `Fy = W sin θ`, `Mz = x̄ · Fy` about the origin
- The canvas draws the load envelope above the x-axis with arrows along the load direction; the resultant panel shows each equivalent resultant and the equilibrium panel reports it at `(x̄, 0)`.
- Limits: 24 distributed loads, intensities up to `1e12 N/m` and total loads up to `1e12 N`.

### Equilibrium formulation and conventions
- SI units internally: force in N, position in m, moment in N·m. `1 kN = 1000 N`.
- Angles are measured counterclockwise from the +x axis and normalised to `[0, 360)`.
- `Fx = F cos θ`, `Fy = F sin θ`, `Rx = ΣFx`, `Ry = ΣFy`, `R = √(Rx² + Ry²)`, `θR = atan2(Ry, Rx)`.
- `Mz = Σ(x·Fy − y·Fx)` about the origin; positive is counterclockwise. A resultant within numerical tolerance of zero is reported as zero with an undefined direction; invalid input is rejected before calculation.
- Equilibrium is formulated about the origin as three equations in the support unknowns `u`:
  - `ΣFx = 0`: applied `Fx` plus support reaction `x` components.
  - `ΣFy = 0`: applied `Fy` plus support reaction `y` components.
  - `ΣMz = 0`: applied force moments `Σ(x·Fy − y·Fx)`, applied free couples, plus reaction moments `Σ(x·Ry − y·Rx)` and fixed-support reaction moments.
- Roller reaction column: `[nx, ny, x·ny − y·nx]ᵀ`, where `n = (cos(θs + 90°), sin(θs + 90°))` is the unit normal to the roller surface at angle `θs`. A negative solved `Rn` means the reaction acts opposite to that normal; MechLab flags this because a physical unilateral roller can only push, not pull.
- The system is assembled as `A·u = b` with `b = −[ΣFx, ΣFy, ΣMz]` of the applied loads, and solved by Gaussian elimination with full pivoting after row normalisation (relative rank tolerance `1e-9`).
- Verification recomputes `ΣFx`, `ΣFy`, `ΣMz` including loads, applied moments and solved reactions. Residuals are compared against `max(1e-6 N, 1e-9 × total force scale)` for forces and `max(1e-6 N·m, 1e-9 × total moment scale)` for moments.

### Classification: solvability vs. structural stability
MechLab classifies using the actual rank of the assembled system, not just the number of unknowns:
- **Unsolvable / singular** — the equations are inconsistent (`rank([A|b]) > rank(A)`). No reaction values exist, so none are reported or fabricated and verification is unavailable.
- **Unstable** — `rank(A) < 3`, so the supports cannot restrain all three planar rigid-body motions; `3 − rank(A)` rigid-body degrees of freedom remain free. If the equations are consistent with a unique solution for the current loads, those reactions are shown but the structure is still reported as unstable. If the rank-deficient system admits infinitely many solutions, no reactions are reported.
- **Statically indeterminate** — the system is consistent, `rank(A) = 3`, and there are more than three unknowns. Infinitely many reaction distributions satisfy equilibrium; MechLab reports the redundancy and does not display or invent a particular distribution.
- **Statically determinate** — the system is consistent, `rank(A) = 3` and there are exactly three unknowns, giving one unique reaction set.

Stability is therefore reported separately from equilibrium solvability: a solvable load case on an unstable structure can have reactions, but that does not make the structure stable.

### Example systems (analytically verifiable)
- **Simply supported beam** — pin at `x = 0`, roller at `x = 6 m`; 12 kN at 2 m and 18 kN at 4 m: `A·Ry = +14 kN`, `B·Rn = +16 kN`.
- **Cantilever beam (fixed)** — fixed at `x = 0`; 12 kN down and 3 kN left at 4 m, plus 4 kN·m clockwise applied moment: `Rx = +3 kN`, `Ry = +12 kN`, `Mz = +52 kN·m` (CCW).
- **Unstable: two vertical rollers** — rollers at `x = 0` and `x = 4 m`; 10 kN at midspan: `Rn = +5 kN` each, `rank(A) = 2`, flagged unstable.
- **Indeterminate: pin + two rollers** — 4 unknowns, `rank(A) = 3`, 1 redundant reaction, no unique solution reported.
- **Beam on an inclined roller (30°)** — pin at `x = 0`, roller at `x = 6 m` with surface at 30°; 20 kN at midspan: `B·Rn = 20/√3 kN` along the 120° normal, `A·Rx = 10/√3 kN`, `A·Ry = +10 kN`.
- **Unstable & unsolvable: horizontal load on rollers** — horizontal load on horizontal-surface rollers: `rank(A) = 2`, `rank([A|b]) = 3`, inconsistent, no solution.

### Assumptions and limitations
- The model is a single planar rigid body in first-order static equilibrium. Internal forces, multi-body mechanisms, member self-weight, deformation compatibility, buckling, friction and dynamics are not modelled; add self-weight or other loads explicitly.
- Supports are ideal: frictionless pins and rollers, and perfectly rigid fixed supports.
- Roller constraints are modelled as bilateral (they can pull as well as push) for the linear solve; a negative `Rn` is flagged as physically unattainable by a unilateral roller.
- Stability is first-order rank-based stability (`rank(A) = 3`) and does not detect geometric or material instability beyond rigid-body constraints.
- Out-of-plane actions (`Fz`, `Mx`, `My`) and 3D effects are not supported.
- Applied free moments are not drawn on the canvas; they appear in the applied-moment controls and the equilibrium panel.
- Distributed loads are supported only on straight segments of the x-axis (`y = 0`) with linearly varying intensity; they are replaced by their equivalent resultants, not by internal beam analysis.
- Workspace limits: up to 12 supports, 24 applied moments, 24 distributed loads, coordinates within `±1e9 m`, forces within `1e12 N`, intensities within `1e12 N/m`, and applied moments within `±1e12 N·m`.

### Persistence keys
- `mechverse.mechlab.forces.v1` — force list (unchanged from the force-only workspace).
- `mechverse.mechlab.supports.v1` — support list.
- `mechverse.mechlab.moments.v1` — applied free-moment list.
- `mechverse.mechlab.distributedLoads.v1` — distributed-load list.
- `mechverse.projects` — dashboard projects.
- `mechverse.language` — selected interface language (`en` or `ar`).

### Tests
```bash
pnpm test        # run the Vitest suite once
pnpm test:watch  # watch mode
```
The suite contains 237 tests across 13 files. Engine tests live in `src/features/mechlab/engine/`:
- `statics.test.ts` — force resolution, resultant, moment, tolerance, validation and equivalent-force contributions.
- `distributedLoads.test.ts` — uniform, triangular and trapezoidal resolution, resultants and centroids, units, tolerance snapping, exact cardinal directions, validation and limits.
- `linearSystem.test.ts` — pivoting, rank, consistency, unique/non-unique/inconsistent systems and edge cases.
- `equilibrium.test.ts` — pin, roller, fixed reactions, inclined rollers, multiple forces, applied moments, distributed loads, sign conventions, unstable, singular/inconsistent, indeterminate, rank-deficient-but-solvable systems, verification tolerances and input validation.

Supporting tests cover equilibrium presets, workspace storage/persistence contracts, support and distributed-load form drafts, canvas fit/zoom math and distributed-load geometry, number formatting, force form drafts, and i18n dictionary parity, interpolation and language metadata.

## Internationalization (i18n)
- Custom, dependency-free setup: dictionaries in `src/i18n/en.json` and `src/i18n/ar.json`, provider/hook in `src/i18n/I18nContext.tsx`, and the compact EN / AR toggle in `src/i18n/LanguageToggle.tsx`.
- Switching language updates `<html lang dir>` (`en` → `ltr`, `ar` → `rtl`) and persists the choice under `mechverse.language`.
- The global workspace chrome (sidebar navigation, Overview, My Projects, shared header/notices, and dashboard shell) is translated, and the shell mirrors for RTL. Arabic uses a system Arabic font fallback stack in `src/styles.css`.
- MechLab interface strings are localized in English and Arabic, including forms, lists, validation messages, results, solution steps and canvas summaries, with RTL layout mirroring. Canvas text stays numeric/Latin for legibility; descriptive tooltips and accessible labels are translated.

## Current scope
MechLab 2D statics and rigid-body equilibrium is functional, including distributed loads (uniform, triangular and trapezoidal) represented by their equivalent resultants. Other engineering laboratories (beam analysis and beyond) remain planned for later phases.

## Project data
Projects are stored in the browser under `mechverse.projects`. Export a JSON backup from the Recent Projects section.
