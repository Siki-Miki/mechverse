# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are engineering students — learners in statics and mechanics courses and self-learners — who are studying 2D statics and rigid-body equilibrium. They use MECHVERSE to build intuition, check problems, and see forces, supports and reactions on an interactive canvas. (Confirmed in init interview.)

## Product Purpose

MECHVERSE is a browser-based engineering workspace that unites a growing suite of engineering laboratories in one place for engineering students. Its long-term identity is an all-in-one lab suite covering mechanics, materials, design, circuits, math and simulation; breadth across those labs defines long-term success. Today the suite's working product is MechLab, a 2D statics and equilibrium workspace where students add forces, distributed loads, supports and applied moments on a canvas and read the resultant, moment, structural classification, support reactions, verification and step-by-step solution notes. Near-term success is depth in MechLab: students come for MechLab, and it should be made deeper before other labs are built. (Confirmed in init interview; feature facts from repository.)

## Positioning

One browser workspace for engineering students that brings together six engineering labs rather than a single-purpose calculator. MechLab's distinguishing mechanism is its canvas-first, transparent statics workspace: it classifies each structure from the actual rank of the assembled equilibrium system, shows verification residuals, equations and solution notes, and never fabricates reactions for unstable, singular or indeterminate cases. (Suite position confirmed in init interview; MechLab mechanism observed in repository.)

## Operating Context

Students work in a browser, on desktop and smaller viewports, in English or Arabic (right-to-left). Typical workflows: create and organize projects (Draft / In progress) in My Projects; open a project-linked MechLab workspace or use the standalone workspace; load one of the example systems (simply supported beam, cantilever, inclined roller, unstable and indeterminate beams, force-system examples) or enter their own; adjust inputs via forms or by dragging on the canvas (pan/zoom, Fit, Shift snaps force direction to 15°); read the resultant, equilibrium classification, reactions, verification and solution notes. Data is currently kept only in this browser via localStorage; users back up, move or restore project data as JSON files from Settings.

## Capabilities and Constraints

### Confirmed functional capabilities (observed in repository)

- **Workspace shell**: Overview, My Projects, Settings and six-lab navigation; hash-based routing (`#/overview`, `#/projects`, `#/settings`, `#/labs/<key>`); project create/edit/delete/search; project status Draft or In progress; JSON export/import with validation, pre-import backup and undo; three demo projects seeded when no saved projects exist; a project-linked MechLab workspace with save/unsaved state and auto-save-on-leave; 64 KB workspace snapshot limit.
- **MechLab — 2D statics & equilibrium** (`src/features/mechlab/`):
  - Forces (N or kN, direction angle CCW from +x, application point x/y in metres).
  - Distributed loads on x-axis segments (`y = 0`, `x1 < x2`), uniform/triangular/trapezoidal, N/m or kN/m, modelled only through their equivalent resultant.
  - Ideal supports: pin (Rx, Ry), roller (Rn normal to a configurable surface angle), fixed (Rx, Ry, Mz); stable labels A, B, C, …
  - Applied free moments in N·m with CCW/CW sense.
  - Interactive canvas: pan/zoom, Fit, draggable handles for forces and supports, dashed reaction arrows and fixed-support reaction moment arcs; applied free moments are listed in panels, not drawn.
  - Resultant panel and equilibrium panel: components, magnitude, direction, moment about origin, line of action, per-force breakdown, structural classification, rank statistics, per-support reactions, equilibrium verification, equations `A·u = b`, solution steps, solver warnings, assumptions and limitations.
  - 11 example systems with stated analytical answers.
- **Solver conventions**: SI units internally (N, m, N·m); angles CCW from +x; Mz positive CCW; `Fx = F cos θ`, `Fy = F sin θ`, `Mz = x·Fy − y·Fx` about the origin; `A·u = b` solved by Gaussian elimination with full pivoting after row normalisation (relative rank tolerance 1e-9); residuals checked against absolute and relative tolerances.
- **Structural classification (honesty rules)**: statically determinate, statically indeterminate, unstable with or without reactions, unsolvable/singular (inconsistent), no supports. Reactions are shown only when a unique solution exists; unstable, singular or indeterminate systems never receive fabricated reactions. A negative roller reaction is flagged as unphysical for a unilateral roller.
- **Limitations (explicit in repo and UI)**: single planar rigid body, first-order statics only; no internal forces, multi-body mechanisms, member self-weight, deformation compatibility, buckling, friction, dynamics, or 3D/out-of-plane actions; distributed loads only on straight x-axis segments; ideal supports. Workspace limits: 12 supports, 24 applied moments, 24 distributed loads, coordinates ±1e9 m, forces and intensities up to 1e12, applied moments ±1e12 N·m. Projects: max 500, name up to 200 characters, import file up to 1,000,000 bytes.
- **Languages**: full English and Arabic interface dictionaries (`src/i18n/en.json`, `src/i18n/ar.json`), `<html lang dir>` switching (`en` → ltr, `ar` → rtl), persisted language choice, RTL mirroring of shell and MechLab; canvas text stays numeric/Latin.
- **Planned labs**: MaterialLab, DesignLab, CircuitLab, MathLab and SimulationLab exist as "coming soon" placeholder pages with planned capabilities listed; they are not functional.

### Confirmed constraints

- **Do not modify engine logic files.** The MechLab solver engine (`src/features/mechlab/engine/` — `statics`, `distributedLoads`, `linearSystem`, `equilibrium` and their tests) is off-limits for modification. UI, design and content work must treat it as a fixed dependency; any change there requires explicit user authorization. (Confirmed in init interview.)
- **Bilingual EN/AR with RTL is binding.** English and Arabic interfaces, including right-to-left layout and localized MechLab content, must be preserved as a permanent requirement. (Confirmed in init interview.)
- **MechLab depth comes first.** Deepen MechLab before building other labs; the other five labs stay clearly marked "coming soon" placeholders for now. (Confirmed in init interview.)

### Undecided / open

- **Storage and sync model**: the app is currently browser-only (localStorage, no accounts, no backend). Whether it stays local-only or later adds accounts, cloud sync or server-side storage is undecided.
- **Timeline and detailed scope for the five planned labs**: undecided beyond remaining placeholders for now.
- **Success metrics**: no quantitative product success metrics have been defined.

## Brand Commitments

- **Binding**: bilingual English/Arabic interface with full RTL support (confirmed above).
- **Observed in the product (recorded as existing assets; not separately confirmed as binding)**: the name **MECHVERSE**; tagline "ENGINEERING BEYOND LIMITS." / "Engineering beyond limits."; sidebar brand subtitle "ENGINEERING WORKSPACE"; the "engineering laboratories" / six-lab naming (MechLab, MaterialLab, DesignLab, CircuitLab, MathLab, SimulationLab); voice that is concise, technical and student-encouraging ("Think it. Model it. Understand it.", "Built for precision").

## Evidence on Hand

- Working codebase: React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, Lucide icons (`src/`); production build in `dist/` (generated).
- `README.md`: full feature list, MechLab mathematics and conventions, classification rules, example answers, limitations and persistence keys.
- Test suite: 237 tests across 13 files (per README), including engine tests in `src/features/mechlab/engine/` and storage, i18n, canvas and draft tests.
- 11 analytically verifiable example systems in `src/features/mechlab/model/` (`presets.ts`, `equilibriumPresets.ts`).
- EN/AR translation dictionaries in `src/i18n/`.
- Persistence keys: `mechverse.projects`, `mechverse.projects.backup`, `mechverse.language`, `mechverse.mechlab.forces.v1`, `mechverse.mechlab.supports.v1`, `mechverse.mechlab.moments.v1`, `mechverse.mechlab.distributedLoads.v1`.
- **Absent (do not fabricate)**: real users, accounts, testimonials, case studies, press, usage analytics, pricing, benchmarks, external assets, or any hosted marketing site. The three seeded demo projects ("Simply Supported Beam", "Stress–Strain Study", "Statics — Force System") are illustrative placeholders, not real saved work.

## Product Principles

1. **Students first** — every surface serves engineering students learning mechanics; explain, verify and show the reasoning, not just print a number.
2. **Depth before breadth in MechLab** — make the one functional lab deeper and more trustworthy before adding the five planned labs.
3. **One workspace, growing suite** — long-term identity is an all-in-one engineering lab suite in a single browser workspace; new labs should fit that shared shell.
4. **Never fabricate results** — classify honestly from the actual system rank; show verification, equations, steps, warnings and assumptions, and hide reactions when no unique solution exists.
5. **Bilingual by design** — English and Arabic with full RTL parity are first-class, not an add-on.

## Accessibility & Inclusion

Confirmed as an open quality goal, not a formal standard: no WCAG conformance is claimed or required. The current implementation includes keyboard-operable controls, visible focus styles, ARIA labels/live regions, reduced-motion support and RTL mirroring for Arabic. Future surfaces should keep accessibility as a quality goal and avoid claiming conformance until it is verified.
