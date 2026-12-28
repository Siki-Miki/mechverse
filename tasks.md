# MECHVERSE — Milestones & Task Plan

**Source:** Final synthesized design critique (Design Health **22/40 · Acceptable**; **P0 0 · P1 7 · P2 12 · P3 7**)
**Created:** 2026-12-26
**Status:** Planning only — no source code changes made by this file.
**Goal:** Resolve findings **F1–F26** in priority order without touching `src/features/mechlab/engine/**`, while keeping the bilingual EN/AR product and RTL parity intact.

---

## Ground rules

- **Do not modify `src/features/mechlab/engine/**`.** The solver is a fixed dependency (PRODUCT.md constraint). All work below is UI, shell, copy, styles, hooks that do not change solver logic, and tests.
- **Bilingual by default:** every copy/CSS/layout change must be verified in **English (LTR)** and **Arabic (RTL)** at both **1440×900** and **390×844**.
- **Never fabricate results:** preserve the honesty rules around structural classification, hidden reactions when no unique solution exists, and verification residuals.
- **Do not chase detector noise:** Inter is documented in DESIGN.md; `codex-grid-background`, `dark-glow`, and active-nav `side-tab` are intentional. Treat `design-system-*` advisories as token-discipline work, not 260 visual bugs.
- **Status convention:** mark each task `[x]` only after its “Done when” checks pass; add the verification evidence (screenshot name, test output, or PR note) under the task.
- **Commands:** `pnpm test`, `pnpm build` (includes `tsc -b`), manual checks on `pnpm dev`. There is no React DOM test library installed; UI/ARIA checks are manual browser + keyboard checks unless a task mentions existing Vitest suites.

---

## Milestone overview

| Milestone | Theme | Findings covered | Exit criterion |
|---|---|---|---|
| **M1** | Answer-first MechLab composition | F1, F2 | On a solved structure, the verdict + reaction values are visible without initial scrolling at 1440×900; on mobile the canvas appears before long forms; no dead column. |
| **M2** | Canvas legibility & input control | F3, F4 | No clipped/overlapping labels across all 11 presets at both viewports; wheel scrolls the page unless an explicit zoom modifier is held. |
| **M3** | Typography, contrast & token discipline | F5, F20 | Functional text ≥ 12px (equations/body larger), contrast ≥ 4.5:1, `N·m` casing correct, token mapping documented. |
| **M4** | Mobile touch & shell accessibility | F6, F7, F10, F25 | All controls ≥ 44×44 hit area; drawer is keyboard/AT-operable; sidebar fits 1440×900; topbar stays reachable on long pages. |
| **M5** | Safe destructive actions & recovery | F8, F9, F14, F24 | Destructive actions use danger treatment, have backup + Undo or confirmation, and report truthfully with contextual toast icons. |
| **M6** | Flows, guidance & error clarity | F11, F12, F13, F15, F17, F18, F19 | Creating/editing projects is consistent and never hidden by filters; MaterialLab placeholder meets PRODUCT.md; equilibrium and validation messages are clear; shell hierarchy is tightened. |
| **M7** | Consistency polish & semantics | F16, F21, F22, F23, F26 | Tools tabs stay single-line, copy pluralizes correctly, moments accept kN·m, one primary per view, heading outline is valid. |

**Suggested order / dependencies**

- **M1 → M2** (layout changes affect canvas sizing/labels).
- **M3** can run in parallel with M1/M2.
- **M4** after M1/M2 layout decisions are settled (shares touch/layout CSS).
- **M5** and **M6** after M4 components are stable; some copy tasks in M6/M7 are independent.
- **M7 last**, then the release gate.

---

## Milestone 1 — Answer-first MechLab composition (P1)

**Goal:** For a solved structure, show the structural classification + support reactions first; keep the applied-load resultant secondary; give the canvas the primary workspace area and remove the mobile form-first order.

### - [x] T1.1 — Reorder MechLab so the answer (verdict + reactions) leads (`F1 · P1 · H8/H2`)
- **Files:** `src/features/mechlab/components/MechLabWorkspace.tsx`, `ResultsPanel.tsx`, `EquilibriumPanel.tsx`, `src/i18n/en.json`, `src/i18n/ar.json`, `src/styles.css`.
- **Do:**
  - Lead the right-hand rail with classification + per-support reactions (or the honest empty/unsolvable state), with the Resultant & moment panel as a secondary/tabbed or collapsed view.
  - Keep the canvas status chip and verification summary consistent with the new order.
  - On the simply supported beam example, reactions A = +14 kN and B = +16 kN must be reachable without scrolling at 1440×900 when the example loads.
- **Done when:** At 1440×900 in EN and AR, loading `Simply supported beam` shows the equilibrium verdict and reaction values above the fold; no duplicated “ANALYSIS/Resultant” hero dominates the first screen; indeterminate/unsolvable states still hide reactions honestly.
  - **Evidence:** Live 1440×900 EN/AR (Brave/CDP): default rail tab is Equilibrium & reactions / الاتزان وردود الفعل showing structural classification + reaction cards; Resultant & moment is a secondary tab with no duplicated hero; simply-supported shows A=+14 kN and B=+16 kN above the fold (value bottoms y=691/827 EN, 691/817 AR; B card bottom 896 EN / 886 AR). Indeterminate-beam verified in AR: 0 `.ml-rx-card`, hidden-reactions message, no verification. Rail tabs: stable aria-controls ids, hidden panel toggling, roving tabindex, ArrowLeft/Right/Home/End with RTL swap verified live. `pnpm.cmd test` 336/336, `pnpm.cmd build` passed, engine diff empty.

### - [x] T1.2 — Rebalance the desktop grid and remove the dead column (`F2 · P1 · H8`)
- **Files:** `src/styles.css` (`.ml-grid`, `.ml-canvas-stage`, responsive rules at lines ~34, 432–478), `MechLabWorkspace.tsx`.
- **Do:** Make the canvas the widest/primary workspace column at 1440×900 (currently 419–436px wide vs 372px results, with ~1000px of empty space under the left column). Use collapsible/compact tools, a wider center track, or move results below the canvas so there is no large blank region beside the right rail.
- **Done when:** At 1440×900 the canvas stage is the widest workspace column and the page has no ≥300px full-height empty gap beside the results column; all panels align without horizontal overflow; verified in EN/AR.
  - **Evidence:** Live 1440×900 EN/AR: grid 726px canvas / 356px rail (canvas widest), tools span under canvas, no dead column; scrollWidth==clientWidth (1425, no horizontal overflow); header single row 108px EN/AR. Breakpoints checked live: 1240px+ two-column (canvas 526 vs rail 356 at 1240; stage 540px at ≤1340), 1100/1239 single-column collapsed tools, no horizontal overflow at 1240/1239/1100/901.

### - [x] T1.3 — Mobile order: canvas first, results next, tools progressively disclosed (`F2 · P1 · H8`)
- **Files:** `MechLabWorkspace.tsx`, `ToolsPanel.tsx`, `src/styles.css` mobile breakpoints, `en.json`/`ar.json` labels.
- **Do:** Reorder the 390×844 layout so the canvas appears in/near the first viewport, reactions follow immediately, and force/support/distributed input forms move behind a compact collapsible or bottom-sheet trigger. Fold the long intro copy / project bar where possible.
- **Done when:** At 390×844 the canvas begins within the first viewport (y < 844) after load, reactions are reachable before the long input forms, and adding/editing a force still works by keyboard/touch; EN/AR RTL mirrors correctly.
  - **Evidence:** Live 390×844 EN/AR: canvas panel top 332 EN / 365 AR; stage top 440 EN / 473 AR (bottom 810/843 < 844) so canvas begins in first viewport; DOM/visual order canvas → rail → collapsed tools; reactions before forms; toggle 44px high, aria-expanded=false, expands panel (aria-controls resolves to ml-tools-panel); added a force via mobile form (Forces 2→3) successfully; scrollWidth 390 = clientWidth, RTL mirrors correctly. Note: 901–1239.98px uses a CSS order override so collapsed tools sit under the canvas while DOM stays canvas→rail→tools (deliberate focus-order trade-off documented by reviewer). Screenshots: m1-en-1440-simply-supported, m1-ar-1440-simply-supported, m1-en-390-simply-supported, m1-ar-390-simply-supported.

---

## Milestone 2 — Canvas legibility & input control (P1)

**Goal:** Make the diagram trustworthy at a glance and stop the canvas from trapping page scroll.

### - [x] T2.1 — Collision-safe canvas labels, clipping fix, and on-canvas reaction values (`F3 · P1 · H8/H1`)
- **Files:** `src/features/mechlab/components/StaticsCanvas.tsx`, `src/features/mechlab/canvas/*` label/layout helpers, `src/styles.css` canvas rules.
- **Do:**
  - Add label collision avoidance/leader lines and edge padding so labels do not overlap each other or get clipped (observed: F1 label clipped; R colliding with F3/F2; Mz arc overlapping pin/origin labels).
  - Show per-support reaction magnitudes (and applied moment values/senses) on the canvas, not just identifiers like `A-Ry` / `B-Rn`.
  - Validate `Fit` framing at narrow canvas widths (356×370 mobile, 436+ desktop).
- **Done when:** For all 11 presets at 1440×900 and 390×844, no label overlaps another label or clips the stage; reaction values are readable on the diagram; focus/highlight states still align with selected list items.
- **Evidence:** Deterministic label layout (`canvas/labelLayout.ts`, `CanvasLabels.tsx`) with priority placement, collision avoidance, edge clamping, leaders; grid/filter obstacles + overlay-aware `gridLabelSpecs`. Live DOM audit all 11 presets × EN/AR × 1440×900/390×844: 0 label×label, 0 label×grid, 0 text×overlay (chip/coords), 0 clipped labels; scrollWidth == clientWidth (1425 desktop / 390 mobile). On-canvas reactions signed/3dp matching panel (simply-supported A·Ry +14.000 kN, B·Rn +16.000 kN; cantilever-fixed A·Rx +3.000 kN, A·Ry +12.000 kN, A·Mz +52.000 kN·m CCW; inclined-roller A·Rx +5.774 kN, A·Ry +10.000 kN, B·Rn +11.547 kN); `indeterminate-beam`/`unstable-unsolvable` show 0 reaction labels; moment labels show value + CCW/CW. Selection/highlight aligned both ways; Fit restores baseline; distributed-load labels work; AR RTL canvas stays LTR. `pnpm.cmd test` 364/364; `pnpm.cmd build` passed; engine diff empty.

### - [x] T2.2 — Remove the wheel scroll trap; document zoom controls (`F4 · P1 · H3`)
- **Files:** `StaticsCanvas.tsx` (`wheel` listener around lines 248–266), `src/styles.css` (`touch-action` rules), `src/i18n/en.json:787` hint + `ar.json`, help content if needed.
- **Do:**
  - Make plain wheel/trackpad scroll pass through to the page; require `Ctrl/Cmd + wheel` (or an explicit focus/space zoom mode) to zoom.
  - Keep zoom buttons/Fit/pan working; review `touch-action: none` so mobile page scroll is not blocked outside intentional canvas drags/pinches.
  - Update the canvas hint to say “Ctrl/⌘ + scroll to zoom” (localized) and ensure it remains discoverable at mobile.
- **Done when:** With the pointer over the canvas, a normal wheel scroll moves the page (`scrollY` changes); Ctrl/Cmd+wheel zooms around the cursor; zoom buttons/Fit/pan/drag still work; no hint text describes the old behavior.
- **Evidence:** Plain wheel over canvas passes through without preventDefault (live scrollY 0→450); Ctrl/Cmd+wheel preventDefault and zoom around cursor (×1.127 / ×0.887) with scrollY constant and visualViewport.scale 1; zoom buttons/Fit/pan/drag work; touch-action stage/svg pan-y, handle/support-hit none. Hint + help copy updated EN/AR (new compact mobile hint + `hintMobile` key); live 390×844 hint fully above fold (EN y 794.5–807.3, AR y 827.5–840.3) and desktop hint unchanged at 1440; no old hint copy remains; no console errors across preset sweeps. `pnpm.cmd test` 364/364; `pnpm.cmd build` passed; engine diff empty. P3 residuals (non-blocking): `y (m)` grid axis label suppressed when under chip; AR mobile hint 3.7px fold clearance; native touch swipe/pinch covered statically/pointer events, not CDP-injected.

---

## Milestone 3 — Typography, contrast & token discipline (P1)

**Goal:** Make engineering content readable at normal viewing and stop hard-coded visual drift.

### - [x] T3.1 — Functional type floor and Arabic readability (`F5 · P1 · H8/H4`)
- **Files:** `src/styles.css` (all typography rules), affected components in `src/App.tsx`, `src/components/SettingsPage.tsx`, `src/features/mechlab/components/**`, plus `DESIGN.md` if the type scale is updated.
- **Do:**
  - Apply a practical floor: functional labels/captions/table content ≥ 12px; body/equation prose 14–16px; reserve < 12px for non-essential decorative codes only. Prioritize MechLab equations/readouts, table headers, sidebar labels, hints, footnotes.
  - Recheck Arabic: ligatures/letter-spacing resets and adequate sizes (Arabic needs at least the same floor as Latin, ideally +1–2px for small labels).
  - Reduce letter-spacing on tiny uppercase labels where it hurts legibility.
- **Done when:** No functional text is below 12px at 1440×900 or 390×844; MechLab equations/hints/table headers are readable without zoom; EN and AR checks pass; no layout overflow from larger type.
- **Evidence:** Type floor: all functional CSS text raised to >=12px via `:root` tokens (`--font-size-caption/label/micro/mono` 13/12/12/12) with `html[lang="ar"]` bumps (label/micro 13px, caption 14px) and `html[dir="rtl"]` tracking-token reset; only allowlisted sub-12 exceptions remain (`.coordinate` 8px decorative aria-hidden hero art; icon-only `.project-toolbar .outline-btn{font-size:0}`); literal sub-12 font-size declarations 143→1. Caps tracking reduced (0.4–0.6px; section-kicker 1.2px; module-index 0). On-canvas SVG sizes raised in lockstep (ticks/axis/origin 12px; labels 12–12.5px, line-heights 14–15px; expanded CANDIDATE_OFFSETS [14,28,44,62,82]); CanvasGrid yields to placed dynamic labels + overlays. Dense-layout guards added (eq-stats auto-fit/min 112px, rx-grid minmax 132px, wrapping label rows/method body, moment-input padding). Live DOM audit (1440×900 & 390×844, EN/AR, Overview/Projects/Settings/MechLab/placeholder/Help/create-project/Settings-confirm/mobile drawer/inputs/SVG): 0 functional text <12px; RTL computed letter-spacing 0 on all visible RTL text outside [dir=ltr]/lang-toggle; no horizontal overflow (1425/1425 desktop, 390/390 mobile); 11 presets × 4 viewports × EN/AR (including 360/375) = 0 label collisions/clips, min canvas font 12px; `pnpm.cmd test` 486/486; build passed; engine diff empty. P3 residual: 360px AR internal table scroll ~7px on 3 presets (by design `.ml-table-scroll`); 1440 rail-internal table scroll by column width.

### - [x] T3.2 — Contrast fixes, token mapping, and unit casing (`F5, F20 · P1/P3 · H2/H4`)
- **Files:** `src/styles.css`, affected button/muted text rules, components using uppercase thead/th classes, `DESIGN.md`.
- **Do:**
  - Fix low-contrast text/buttons observed at **3.2–4.4:1** (muted captions/sidebar labels, white on blue gradient buttons) to ≥ **4.5:1** for normal text.
  - Map functional colors, font sizes, and radii to DESIGN.md tokens or add missing documented tokens; reduce new literals (139 distinct undocumented hex literals currently exist). Don't blindly rewrite intentional illustration/grid/gradient colors.
  - Exempt unit symbols from uppercase transforms and render **`N·m`** (not `N·M`) in the force breakdown/table headers.
- **Done when:** Contrast checks pass for functional text/buttons in both languages; token changes are documented in `DESIGN.md` or a token map; rendered force breakdown header reads `Mz (N·m)`; `impeccable detect` advisory counts trend down without introducing regressions.
- **Evidence:** Contrast: muted ink unified on retuned `--color-ink-500` (#8095ad), grid ticks `--color-grid-tick` (#7891ac), placeholder ink-500; primary buttons gradient `--color-action-blue-strong` (#1b76c4)→`--color-action-blue-deep` (#1766ba) = 4.73/5.76 white contrast with hover `brightness(.94)` (darkens); removed unused 3.53:1 `--color-action-blue`; verified static 85+ pairs and live computed audit all functional text/buttons/placeholders ≥4.5:1 EN/AR at both viewports. Tokens: `:root` color/type/tracking/radius/spacing tokens + state/moment/readout/overlay pairs mapped into functional rules; gradients/illustration/canvas geometry left literal and documented; `DESIGN.md` front-matter, `### Token Map`, Dual-Scale/Cursive Tracking/Unit-Casing rules and component prose synced (incl. `rounded.tag` 5px/`rounded.wide` 10px). Literal hex in styles.css 412 distinct / 708 occurrences (HEAD) → 389 distinct / 598 occurrences; `impeccable detect src` advisories 266→119, anti-patterns unchanged 11 (pre-existing side-tab/Inter). Unit casing: exemption rule `:is(<uppercase containers>) :is([dir="ltr"],.unit){text-transform:none;letter-spacing:0}` + `.ml-loa-formula{text-transform:none}`; live EN/AR force breakdown header renders `Mz (N·m)` (plus `θ (°)`, `Fx (N)`, `Fy (N)`) inside isolated `[dir=ltr]` spans with computed `text-transform:none`, no `N·M` in i18n; new `src/designSystem.test.ts` (13 tests) pins floor/token resolution/contrast/casing/DESIGN parity; `.ml-table-scroll` fits at 390 EN/AR (≤390 cell padding 2px), 0 table internal overflow; residual AR 360px scroll ~7px on 3 presets. `pnpm.cmd test` 486/486; build passed; engine diff empty.

---

## Milestone 4 — Mobile touch & shell accessibility (P1)

**Goal:** Make every primary control usable one-handed and by keyboard/screen reader, and keep the shell chrome reachable on long pages.

### - [x] T4.1 — Enforce ≥ 44×44 touch targets (`F6 · P1 · H4/H5`)
- **Files:** `src/styles.css` (buttons, `.row-action`, `.icon-btn`, modal actions, settings actions, language toggle), `src/App.tsx`, `SettingsPage.tsx`.
- **Do:** Expand hit areas (padding/pseudo-elements) for project row actions (currently 25×25), menu (33), drawer close (32), nav items (41 tall), language toggle (29×21), mobile Export (43×40), modal action buttons (34–36), settings buttons (36).
- **Done when:** At 390×844 every interactive target measures at least 44×44 CSS px hit area in a DOM audit; spacing prevents adjacent mis-taps; visual design stays compact; keyboard focus remains visible.
- **Evidence:** Touch targets: `--touch-target-min:44px`; late `@media (max-width:760px),(pointer:coarse)` block sets real 44x44 boxes for modal/toast close/fixed icon controls (with `flex-shrink:0`), row actions, nav items, language/unit/type toggles, modal/settings/help/toast actions, inputs/selects, MechLab tool tabs/row mains/method summaries/zoom/fit/moment-add/selectable table rows; project row mobile grid `minmax(0,1fr) auto auto` + 6px action gap; shell focus-visible rings incl. inset for scroll/overflow items; coarse-pointer desktop hides mobile menu/close. Live DOM audit at 390x844 EN/AR across Overview/Projects/Settings/MechLab (forms/tabs/rows/rail/zoom/fit), Help and all confirm/modals, drawers, long toast messages: 0 visible enabled targets under 44px (min 44), 0 overlaps, no horizontal overflow (doc 390/390). Specific repros: AR reset-confirm close 44x44 (was 40.16x44), EN/AR long toast dismiss 44x44 (was 37.59–42.95x44). Desktop fine-pointer density unchanged (e.g. 30px icon buttons, 41px nav, 25px row actions). `src/designSystem.test.ts` pins touch token/topbar/z-index/touch rules. P3 residual: shrinking back ≤760 with desktop-sidebar focus drops focus to body (common responsive behavior, not a T4.1 failure).

### - [x] T4.2 — Mobile drawer: focus, Escape, ARIA, and overflow (`F7 · P1 · H3/H4`)
- **Files:** `src/App.tsx` (mobileNav state, menu button around lines 465–495, Escape handler 129–143), `src/styles.css` mobile sidebar rules.
- **Do:**
  - Add `aria-expanded` + `aria-controls` to the menu button, `aria-modal`/dialog semantics as appropriate, move focus to the drawer on open, trap Tab inside, close on Escape, and restore focus to the menu button.
  - Ensure the drawer closes via close button/scrim/navigation; compact or scroll only the nav region so the user row is not cut off (content is 927px in an 844px viewport).
- **Done when:** Keyboard-only open/close/traverse works in EN and AR; Escape closes the drawer; focus never remains on the off-screen menu button; screen reader announces expanded state; user row fully reachable.
- **Evidence:** Mobile drawer: menu button `aria-expanded`/`aria-controls="app-sidebar"`; aside gets `role=dialog`, `aria-modal=true`, localized label (`sidebar.navigationLabel` EN/AR) and `tabIndex=-1` only while open; scrim `tabIndex=-1`/`aria-hidden`; `<main inert>` while open; focus moves to close button on open, Tab/Shift+Tab trapped and wraps via pure `trapTabTarget` (`src/lib/focusTrap.ts` + 6 tests; `.sidebar-nav tabIndex=-1` avoids scroll-container bounce); Escape/close/scrim/nav/hash-close restore focus to menu; Help CTA transfers focus to Help modal; resize to desktop closes, strips dialog semantics/scrim/inert and hands focus to visible desktop nav. Closed drawer `visibility:hidden` (not tabbable); only `.sidebar-nav` scrolls, bottom user row/Settings/Help pinned visible at 390x844 (user row bottom 832/844) incl. AR; RTL mirrors correctly. Live keyboard-only EN/AR verified open/close/traverse/wrap/Escape; 0 console errors. P3 residuals: shrink-back focus to body when closed; no component-level drawer tests (no DOM test library).

### - [x] T4.3 — Fit the desktop sidebar at 1440×900 (`F10 · P2 · H8`)
- **Files:** `src/styles.css` sidebar/brand/nav/help-card/bottom rules (lines ~5, 541–543).
- **Do:** Tighten vertical spacing or pin the help/user block so the sidebar does not scroll or clip the “Engineer / Free workspace” row at 900px height; avoid visible internal scrollbar on default desktop.
- **Done when:** At 1440×900 no sidebar vertical scrollbar appears and the full user row + Settings/Help CTA are visible; at smaller heights the sidebar scrolls cleanly without clipping focus targets.
- **Evidence:** Sidebar fit: desktop `min-width:761px` tuning + flex `.sidebar-nav` scroll region; at 1440x900 EN `.sidebar` 900/900, `.sidebar-nav` 492/492, AR 900/900 and 490/490, user row bottom 888, Settings/Help CTA visible, no internal scrollbar, no horizontal overflow. At 1440x700 EN/AR outer fits 700/700 and nav scrolls internally with user row visible; at 1440x560 (`max-height:600px` fallback) sidebar becomes single outer scroll container (`.sidebar-nav` overflow visible, sidebar content 823–829px) and scrolling reveals full user row/Settings/Help. Desktop nav density unchanged; `pnpm.cmd test` 496/496; build passed; engine diff empty.

### - [x] T4.4 — Keep the topbar reachable on long pages (`F25 · P3 · H1`)
- **Files:** `src/styles.css` (`.topbar`), `src/App.tsx`.
- **Do:** Make the topbar sticky or provide a compact sticky control row so breadcrumb, language toggle, and status remain reachable while scrolled deep into MechLab/Settings; ensure it does not cover content or break mobile drawer layering.
- **Done when:** Scrolled to 50% and 100% of a long page, language switching and breadcrumb remain accessible from the topbar in EN/AR at both viewports; no overlap with page content or drawer/z-index issues.
- **Evidence:** Sticky topbar: `--topbar-height:67px` (58px ≤760), `.topbar{position:sticky;top:0;z-index:10}` opaque `--color-topbar-ink` + border, no blur/shadow; layer order topbar 10 < scrim 19 < sidebar 20 < modal 40 < toast 60 (verified live via computed z-index + elementFromPoint); `html{scroll-padding-top:calc(var(--topbar-height)+12px)}` and `.main-area` focusables `scroll-margin-top` (70px mobile / 79px desktop) keep focus below topbar. Live EN/AR at 50%/100% scroll on long pages (MechLab scrollY up to 1566 desktop / 2472 mobile): topbar top=0, breadcrumb + language toggle visible/hit-testable, real language switch works at depth with scroll retained, no page overflow, drawer opens above topbar and modals/toasts above it; mobile topbar 58px with 96x50 language group + 44x44 menu fits. `pnpm.cmd test` 496/496; build passed; engine diff empty.

---

## Milestone 5 — Safe destructive actions & recovery (P2)

**Goal:** Make high-stakes actions visually distinct and recoverable, matching the care already present in import.

### - [x] T5.1 — Danger treatment for destructive confirmation buttons (`F8 · P2 · H4/H5`)
- **Files:** `src/App.tsx` (delete confirm around line 613, settings confirm around line 616, import confirm 620 review), `src/styles.css`.
- **Do:** Add a shared `.danger-btn` style (danger fill/outline, not blue primary gradient) for `Delete project`, `Clear all projects`, and `Reset to demo data`; keep Cancel focused by default.
- **Done when:** Every destructive confirm uses danger styling distinct from Save/Create; Cancel has initial focus; actions remain accessible in both languages; Tab order is logical.
- **Evidence:** Danger confirm buttons: shared `.danger-btn` (fault tokens: bg `#2c161b`/rgb(44,22,27), text `#ff9eab`/rgb(255,158,171), border `#5a2a32`/rgb(90,42,50), `background-image:none` — not blue primary gradient; hover/disabled/focus-visible; 44px min-height on touch) applied to Delete project, Clear all projects, Reset to demo data and import-replacement submit. Cancel keeps `autoFocus`; verified EN/AR at 1440x900 and 390x844: Cancel initially focused, DOM/Tab order Cancel → [Export JSON first] → danger submit and Shift+Tab reverse, Escape/backdrop/close dismiss, all buttons ≥44px tall at 390, no overflow; `src/designSystem.test.ts` pins `.danger-btn` fault tokens (not primary blue), focus/touch coverage and toast tone modifiers. Pre-existing note: desktop confirm modals have no Tab focus trap (initial focus and order correct).

### - [x] T5.2 — Unified backup + Undo for shell destructive actions (`F9 · P2 · H3/H9/H5`)
- **Files:** `src/App.tsx` (delete 318–327, clear/reset 337–355, import 380–404, confirm dialogs 436–448), `src/lib/projectsStorage.ts` + tests, `en.json`/`ar.json`.
- **Do:** Give Delete project, Clear all projects, and Reset to demo data the same recovery standard as import: save a backup snapshot first and show an Undo action in the toast (persisting until dismissed/focused); add an “Export JSON first” shortcut inside the clear-all confirm; preserve existing import backup/undo behavior without clobbering it.
- **Done when:** Each action can be undone immediately with exact project list restoration; undo toast is keyboard reachable and not auto-dismissed; unit tests cover backup/restore for delete/clear/reset; copy explains what happened and how to recover.
- **Evidence:** Unified shell recovery: new `mechverse.projects.recovery` slot (`ProjectRecovery {version, reason, projects, context}`) with `saveRecovery/loadRecovery/clearRecovery/persistRecovery` in `src/lib/projectsStorage.ts`, kept separate from import-only `mechverse.projects.backup`; write-first `commitProjects`; in-memory `recoveryRef` fallback. Delete project, Clear all projects, Reset to demo data and Import save a snapshot and show a persistent keyboard-reachable Undo toast (action toasts not auto-dismissed — still present >4.6s; plain toasts auto-dismiss ~3.2s and pause on hover/focus). Verified live EN + AR at 1440x900/390x844: Tab+Enter/Space undo restores exact project array (order/IDs/timestamps/workspace), active project, search and prior hash route, then clears the slot; dismiss clears recovery only; Reset from an empty list restores `[]`; "Export JSON first" `.outline-btn` inside clear confirm downloads `mechverse-projects.json` and keeps dialog open/focus; import backup + Undo and Settings "Restore previous data" remain isolated and still work after delete/clear/reset; failed writes show danger alert toast with no Undo and no data change; dirty MechLab workspace edits are preserved on shell Undo via `mergeDirtyWorkspaceIntoRecovery`; silent auto-save reconciles the recovery via `updateRecoveryProjectWorkspace`/`persistRecovery`; blocked/failed Undo keeps the recovery slot with a retry Undo action (`keepRecovery`); reload rehydrates a single persistent Undo notice (StrictMode-safe) and clears invalid/corrupt recovery keys on load. Unit tests in `projectsStorage.test.ts` cover recovery round-trip, exact list/context, empty-list, malformed/wrong-version/duplicate cleanup, write failure/stale cleanup, dirty merge and auto-save reconciliation. `pnpm.cmd test` 526/526; `pnpm.cmd build` passed; engine zero diff. Late P2/P3 hardening verified by code + unit tests/build (browser relay offline during those rounds; main flows live-verified earlier).

### - [x] T5.3 — Confirm or Undo MechLab “Clear all” and “Load example” (`F14 · P2 · H3/H5`)
- **Files:** `src/features/mechlab/components/MechLabWorkspace.tsx` (`handleLoadPreset` 134–142, `handleClear` 168–172, buttons 248–261), workspace snapshot helpers/hooks (no solver engine edits).
- **Do:** When the workspace has content or unsaved project changes, either confirm before replacement/clear or capture an immediate undo snapshot; ensure loading an example into a project workspace still respects dirty/save semantics; keep standalone workspace behavior smooth.
- **Done when:** Clear all and Load example are recoverable (confirm or Undo) in both standalone and project-linked workspaces; dirty indicator/save behavior stays correct; keyboard users can complete and cancel the flow; tests cover snapshot restore.
- **Evidence:** MechLab recovery: `restoreWorkspaceSnapshot` in `workspaceSnapshot.ts` (+5 tests), shared `applyWorkspace`/`restoreSnapshot` in `useMechLabWorkspace`, and `MechLabWorkspace` captures snapshots before Clear all and Load example, showing persistent Undo toasts (`common.undo`) that restore exact entities/IDs/order and prior dirty state. Live EN/AR at 1440x900 and 390x844: standalone default 3/0/0 → Load example 2/2/0 → Undo restores exact 3 forces; Clear all → 0/0/0 with `.ml-canvas-empty` and Clear all disabled → Undo restores exact forces; emptied → Load example → Undo restores empty; project-linked Alpha Beam Saved/Save disabled → Load example/Clear all "Unsaved changes"/Save enabled → Undo returns to "Saved" and baseline; Save persists workspace + `updatedAt` with success/check toast; Gamma Truss "Not saved to project yet" → load example → Undo restores baseline → first save flips to "Saved". Stale Undo toast clears on later content mutations and on route/project changes (not on selection). Clear all uses `.danger-btn`; engine untouched; tests cover snapshot restore.

### - [x] T5.4 — Contextual toast icons & tones (`F24 · P3 · H4/H1`)
- **Files:** `src/App.tsx` toast renderer (line ~636), `src/styles.css` toast classes, notification call sites.
- **Do:** Replace the one-size-fits-all green `ShieldCheck` with an event-appropriate icon/tone: neutral/info for create/update/load example, trash/neutral for delete/clear, check only for verified/saved where appropriate.
- **Done when:** Toast icons match the event across all call sites in EN/AR; color is not the only signal (icon/text still convey meaning); toast layout unchanged.
- **Evidence:** Contextual toast icons & tones: shared `src/lib/notices.ts` tone/icon/action model; info/create (`plus`), update (`pencil`), delete/clear (`trash2`, neutral), reset (`rotate-ccw`, info), import (`upload`), load example (`book-open`), saved/restored/undo result (`check`, success), failures (`triangle-alert`, danger), each tone paired with distinct icon + localized text (not color alone). `.toast.toast-info/.toast-neutral/.toast-success/.toast-danger` and `.toast-action` modifiers use existing tokens; geometry/position/z-index 60/RTL anchor (left 24px in AR)/44px touch buttons/long EN-AR wrap unchanged. Verified across all call sites EN/AR at 1440x900 and 390x844; `designSystem.test.ts` pins tone modifiers; `pnpm.cmd test` 526/526; build passed.

---

## Milestone 6 — Flows, guidance & error clarity (P2)

**Goal:** Make project creation/editing, placeholder pages, validation, and the shell hierarchy predictable and honest.

### - [x] T6.1 — Created project must not hide behind an active search (`F11 · P2 · H1/H5`)
- **Files:** `src/App.tsx` (`visibleProjects` 222–230, `createProject` 292–300, toolbar 558–561).
- **Do:** Clear the search when a project is created (or guarantee the new row is visible/highlighted and offer “Clear search”); never show “No projects match your search” while a just-created project is hidden.
- **Done when:** Create while a non-matching search is active → new project is visible immediately and focus/highlight indicates it; list count and empty state agree; test with empty query and special-character names.
- **Evidence:** Create while search active: `createProject` clears `search`, sets `justCreatedId` (auto-clears ~3.2s via cleaned-up timeout), new row gets `.project-row.is-new` highlight (`background:#102235`, inset blue bar, RTL-mirrored via `html[dir="rtl"]`). QA (EN/AR × 1440×900/390×844, headless Brave isolated profiles): with search "zzz" showing 0 rows + empty state, creating "Beam <2> & #1" → search `""`, rows 3→4, first row `project-row is-new` with inset `rgb(54,165,255)` 2px bar (EN) / `-2px` bar (AR), no "No projects match your search", created toast shown, `is-new` cleared after 3.5s, no horizontal scroll, 0 console/page errors; empty-query and matching-search cases pass.

### - [x] T6.2 — Align create, edit, and help project model (`F12 · P2 · H4/H10`)
- **Files:** `src/App.tsx` (create modal 602, edit modal 603–610, help modal 621–635), `en.json:68` and `ar.json`, `src/i18n/I18nContext.test.ts` if copy tests exist.
- **Do:** Decide one coherent model: either add module/status fields to Create (matching Edit and Help) or correct Help copy and keep Create’s defaults explicit. If module is selectable, clarify which labs are placeholders/coming soon and how that affects opening in MechLab.
- **Done when:** Help steps match actual UI exactly; create and edit fields are predictable; EN/AR copy updated and tested; no dead-end created project.
- **Evidence:** Coherent model: Create = name only (starts in MechLab as Draft), Edit = name/module/status, Help/onboarding copy updated to match. Edit module select marks non-MechLab `soon` options with "· Coming soon"/"· قريبًا" and note explains only MechLab opens; unknown-module fallback kept. Copy updated in both en.json and ar.json (createProject.note, editProject.note, help.steps.one.body, onboarding.steps.one.body). QA EN/AR × both viewports: Help step copy matches i18n exactly; Create modal name-only with MechLab/Draft note; Edit select 6 options, 5 non-MechLab tagged; notes not clipped at 390; switching project module to MaterialLab removes row Open (2→1 buttons) and back to MechLab restores Open + Edit tooltips; no raw keys/overflow/errors.

### - [x] T6.3 — Complete MaterialLab placeholder and “Coming soon” treatment (`F13 · P2 · H4/H10/H2`)
- **Files:** `src/App.tsx` (`labPlans` 66–71, placeholder renderer 585–596), `en.json`/`ar.json` (`placeholder.labs` 176–197), `styles.css`.
- **Do:** Add MaterialLab to `labPlans` + translation keys with 3 planned capabilities; add a visible “Coming soon” badge/label on placeholder pages; reuse the module icon consistently from the modules list; add an “Explore MechLab” CTA on placeholders.
- **Done when:** `#/labs/materiallab` shows capabilities, coming-soon status, consistent icon, and MechLab CTA in EN/AR; all 5 placeholder labs render through the same template; no untranslated keys.
- **Evidence:** `labPlans` gains `materiallab` with 3 capability keys (en/ar): "Stress, strain & elastic constants", "Stress–strain curves & material data", "Yield, fatigue & failure criteria" (+ Arabic). Placeholder template adds `.placeholder-title-row` with `<h1>` + `.ml-badge` coming-soon, keeps module icon/accent (new `.placeholder-icon.violet{background:#282044;color:#b29bff}`), single primary Explore MechLab CTA + outline Back. QA EN/AR × both viewports: all 5 labs (materiallab, designlab, circuitlab, mathlab, simulationlab) render same template with title, "Coming soon/قريبًا" badge, 3 capabilities, 1 primary + 1 outline, distinct accents; MaterialLab shows `lucide-boxes` violet icon; Back → `#/overview`, Explore → `#/labs/mechlab`; no raw keys, no horizontal scroll, 0 errors.

### - [x] T6.4 — Equilibrium panel: one calm diagnosis, less jargon (`F15 · P2 · H2/H8/H10`)
- **Files:** `src/features/mechlab/components/EquilibriumPanel.tsx` (warnings rendering 295, 518–523), `en.json`/`ar.json` equilibrium strings, `styles.css` equilibrium text.
- **Do:** Consolidate the unsolvable/unstable warning wall into one primary diagnosis + at most 2–3 concise reasons; replace leading matrix jargon (`Assemble A·u = b`, `rank([A|b])`) with plain-language statements and move raw working into an expandable “Show working” section; add one clear next step (“Add a support…”, etc.). Increase equation/prose sizes with T3.1.
- **Done when:** Unsolvable, indeterminate, unstable, and determinate states each show a single clear verdict without repeating the same message 3–4 times; a first-year student can state why and what to try; raw math is still available behind disclosure; EN/AR parity.
- **Evidence:** EquilibriumPanel: `classificationCopy` now returns `reasons` (≤2) + `next` per state (no-supports/inconsistent, no-supports/balanced, no-supports/no-loads, determinate, indeterminate, unsolvable, unstable ± reactions); hero renders verdict note + `.ml-eq-reasons` + `.ml-eq-next` next-step; duplicate `.ml-eq-callout` markup/i18n/CSS removed; only roller-pull warnings remain visible outside the disclosure; all other engine warnings, `.ml-eq-stats` and `.ml-eq-breakdown` (A·u = b, equations) moved into a single `<details class="ml-eq-working">` with "Show working/إظهار طريقة الحل" summary; assumptions unchanged; classification notes rewritten in plain language and `headBadges.rankDeficient` → "Not unique/غير فريد". QA (EN/AR × both viewports, 188/188 checks): all states show exactly 1 hero, ≤2 reasons, next step, 0 callout; no `rank(A)`/`A·u = b` in visible text when details closed, visible after keyboard Enter/Space toggle; reactions hidden for indeterminate/unsolvable, shown for determinate/unstable-with-reactions; roller-pull warning visible + localized outside details; AR bullet markers mirrored; no overflow/raw keys/errors. Note: unbalanced force with no supports maps to unsolvableNoSupports ("Unsolvable — no supports"); unstableNoSupports needs balanced loads. New CSS sizes use caption/micro/body tokens (≥12px).

### - [x] T6.5 — Field-level validation messages and ARIA (`F17 · P2 · H9/H5`)
- **Files:** `ForceForm.tsx` (131, 185–270), shared form CSS, `forceDraft.ts` + tests if message keys/validation need adjustment, `en.json`/`ar.json`.
- **Do:** For invalid live values, show a specific message adjacent to the offending field naming the rule (e.g., “Magnitude must be greater than 0”), set `aria-invalid` + `aria-describedby`, use danger styling, and avoid only a generic form-bottom warning. Keep last-valid analysis visible while editing.
- **Done when:** Invalid magnitude (negative/zero/non-numeric) and angle/coordinate errors are announced inline and programmatically; field border/message connect visually; unit tests cover draft validation; manual screen-reader/keyboard check passes.
- **Evidence:** forceDraft `validateDraft` rejects magnitude ≤ 0 with "Magnitude must be greater than 0." (does not let engine domain error overwrite) and maps to new `mechlab.errors.magnitudeNotPositive` (en/ar); ForceForm `errorFor` shows inline errors live for non-empty invalid text, still suppresses untouched empty fields until blur/submit; existing `.ml-error` (role=alert), `aria-invalid`, `aria-describedby`, `.is-invalid` border, edit-mode stale-analysis behavior preserved. Tests updated in forceDraft.test.ts (zero rejected, negative message tightened). QA EN/AR × both viewports: `0`/`-5` → "Magnitude must be greater than 0." (AR Arabic), `abc` → "Magnitude must be a number.", clear+blur → "Enter a magnitude."; each shows single `.ml-error` under field, `aria-invalid="true"`, `aria-describedby` == error id, border `rgb(180,84,95)`; valid value clears all; edit mode invalid keeps prior analysis/force list unchanged with stale warning, fixing updates analysis; no errors.

### - [x] T6.6 — Clarify row actions and mobile Export (`F18 · P2 · H6`)
- **Files:** `src/App.tsx` project table (452–455), toolbar Export (558), `src/styles.css`, `en.json`/`ar.json`.
- **Do:** Make row actions recognizable without memorization: distinct open/workflow icon vs file icon, tooltip/title on edit and open, optional visible label where space allows; on mobile keep Export discoverable (label or accessible tooltip/short label) rather than an unexplained download icon.
- **Done when:** A first-time user can identify Open vs Edit from icon/tooltip; both actions have visible tooltips on hover/focus and keep aria-labels; mobile Export has visible/accessible naming and meets T4.1 target.
- **Evidence:** Row leading icon switched to `FileText` (distinct from Workflow Open / Pencil Edit); Open/Edit buttons get `type="button"`, `data-tooltip`, native `title` removed, aria-labels preserved; `.row-action::after` CSS tooltip shows on hover/focus-visible, positioned toward table interior via `inset-inline-end` (RTL mirrors). Mobile Export: removed ≤390 rules collapsing the button to a 44px icon box and `font-size:0`; `.project-toolbar .outline-btn` keeps `flex-shrink:0`, `white-space:nowrap`, `min-height:44px` so the label stays visible. New key `projects.edit` (en/ar). QA EN/AR × both viewports: icons distinct, tooltip content == data-tooltip, visible on hover and Tab focus on first/last row within `.project-table` and viewport (AR mirrored), aria-labels match templates; 390 Export button labeled "Export JSON/تصدير JSON" ~109–112×46px single line, 8px gap to search, no overlap/horizontal scroll, tap downloads `mechverse-projects.json`; `.row-action` 44×44.

### - [x] T6.7 — De-duplicate Overview/Projects hierarchy and shorten mobile Overview (`F19 · P2 · H8`)
- **Files:** `src/App.tsx` Overview/Projects render (501–561), `en.json`/`ar.json`, `styles.css`.
- **Do:** Keep one primary CTA per screen (resolve `New project` vs `Explore MechLab` competing primaries); remove repeated “Your projects.” + “ALL PROJECTS / All projects” hierarchy; on mobile collapse coming-soon labs into a compact “5 more labs coming soon” group (or horizontal summary) so Recent projects is not buried beneath 6 full module cards.
- **Done when:** Overview and My Projects each have a single clear primary action; duplicate section title is gone; at 390×844 Recent projects/key content appears materially earlier and the page is shorter; EN/AR checked.
- **Evidence:** Overview hero CTA switched to `.outline-btn`; duplicate onboarding primary removed; My Projects empty state no duplicate primary; duplicate "ALL PROJECTS / All projects" heading removed with unused `projects.allKicker/allTitle` keys deleted from both dictionaries; mobile Overview renders `.labs-mobile` (MechLab card + `<details class="labs-more">` summary "5 more labs coming soon/5 مختبرات أخرى قريبًا" containing the 5 soon cards) while `.labs-desktop` shows the 6-card grid at desktop. New key `laboratories.moreComingSoon` (en/ar); DESIGN.md synced. QA EN/AR × both viewports: exactly 1 `.primary-btn` on Overview ("New project"), hero CTA outline, My Projects (populated & empty) 1 primary, onboarding no primary, no duplicate heading; 1440 `.labs-desktop` 6 cards / `.labs-mobile` hidden; 390 `.labs-mobile` visible with 44–45px summary, Enter expands 5 cards, coming-soon click shows planned toast; no horizontal scroll/raw keys/errors. Recent-projects heading moved up ~770px on 390×844 (y ≈ 2045 → 1275 EN; 2053 → 1268 AR) with the labs collapsed, i.e. materially earlier and page much shorter; it still sits below the 844px fold (residual note, not blocking T6.7's "materially earlier" criterion). Cross-task: `pnpm.cmd test` 526/526 across 20 files; `pnpm.cmd build` exit 0; `src/features/mechlab/engine/**` zero diff; EN/AR key parity verified (662 keys each); reviewer PASS (delta re-check after mobile Export fix + dead callout CSS removal + stale allowlist cleanup).

---

## Milestone 7 — Consistency polish & semantics (P3)

**Goal:** Close the remaining small correctness/consistency issues so the engineering workspace reads as trustworthy.

### - [x] T7.1 — Single-line tools tabs with aligned count badges (`F16 · P2 · H8/H4`)
- **Files:** `ToolsPanel.tsx` tab strip, `src/styles.css` `.ml-tabs` rules, `en.json`/`ar.json`.
- **Do:** Prevent “Supports & moments 0” from wrapping with an orphan count badge; shorten labels or use flexible nowrap tabs/badges with enough width; verify Arabic labels too.
- **Done when:** All three tabs and badges stay on one line at 390×844 and 1440×900 with EN/AR text; active state remains clear.
- **Evidence:** `.ml-tool-tabs` grid columns `auto minmax(0,1fr) auto`, `.ml-tool-tab`/label `white-space:nowrap; flex-wrap:nowrap`, count badge `flex-shrink:0; white-space:nowrap`; ≤520px tab gap/padding tightened while keeping `--font-size-label` ≥12px; tab copy unchanged in EN/AR. QA (EN/AR × 1440×900/390×844, isolated headless Brave): 3/3 labels single-line (label rect 1 line, `scrollH-clientH ≤ 1px`, badge vertically aligned ≤0.01px off, badge gap 4px); mobile tab widths EN 64.8/186.7/92.6 inside 356px tablist, AR 59.9/188.1/96.0; active state/panels correct; focus ring 2px solid reachable via Tab.

### - [x] T7.2 — Correct pluralization in EN/AR (`F21 · P3 · H4`)
- **Files:** `en.json` around lines 661, 723; `ar.json`; i18n helpers and `I18nContext.test.ts`.
- **Do:** Fix “1 redundant reactions” and audit nearby count strings for singular/plural rules; use i18next plural keys or explicit count handling for both languages.
- **Done when:** UI shows “1 redundant reaction” vs “2 redundant reactions” (and natural Arabic equivalents); tests cover 0/1/2.
- **Evidence:** Added exported `selectCountKey(count, one, other)` in `I18nContext.tsx` (1 → one, else other); used it for indeterminate warning (`mechlab.equilibrium.warning.indeterminateOne/Other`) in `mechlabI18n.ts` and for `StaticsCanvas.buildSummary` summary strings (`zeroResultantOne/Other`, `generalOne/Other`); removed old `warning.indeterminate`, `summary.zeroResultant`, `summary.general` from both dictionaries. Made nearby count strings count-neutral in EN/AR: `canvas.summary.supportClassification`, `equilibrium.solution.distributedLoads`, `canvas.status.indeterminate`, and four list aria-labels (`Forces ({{count}})` etc.). Tests added: `I18nContext.test.ts` (`selectCountKey` 0/1/2 + EN/AR singular/plural translations + balanced `[[`/`]]` markers), `mechlabI18n.test.ts` (localizeWarnings redundancy 1 vs 2 selects singular/plural via real engine warning input; buildSummary One/Other at 1/2/0 forces). QA: cleared workspace: 1 force → `Forces (1)`/`القوى (1)` summary “with 1 force”, 2 forces → plural; redundancy 1 (supports 3) warning EN “1 redundant reaction…”/AR “رد فعل زائد واحد 1: …”, redundancy 2 (supports 4) EN “2 redundant reactions…”/AR “عدد ردود الفعل الزائدة: 2؛ …”; no “1 redundant reactions”, no raw `[[`/keys. `pnpm.cmd test` 543/543 across 22 files; build passed.

### - [x] T7.3 — `kN·m` option for applied moments (`F22 · P3 · H4`)
- **Files:** `ToolsPanel.tsx` / `MomentControls.tsx`, moment input state/format helpers + tests if present, `en.json`/`ar.json`, `styles.css`.
- **Do:** Add an `N·m | kN·m` segmented control for applied moments matching the force N/kN pattern, converting correctly to base N·m internally; keep labels/announcements accessible.
- **Done when:** Entering 4.5 kN·m produces the same solver result as 4500 N·m; switching units preserves value intent; validation/tests cover conversion; EN/AR verified.
- **Evidence:** New `src/features/mechlab/lib/momentDraft.ts` (+`momentDraft.test.ts`, 8 tests): `MomentUnit = "N·m" | "kN·m"`, `parseMomentDraft` (reuses parseDraftNumber; empty/nan/≤0/range after ×1000 conversion vs `MAX_MOMENT_NM`), `convertMomentDraftUnit` (×1000/÷1000 with `formatDraftNumber`, preserves blank/invalid text, same-unit no-op). `MomentControls.tsx`: draft state, visible `.ml-label-row` with label (`mechlab.moments.magnitudeLabel` updated EN “Moment magnitude”/AR “مقدار العزم”) + `.ml-unit-toggle` `role="group"` `aria-label` from new `mechlab.moments.unitAria` with `aria-pressed` buttons, dynamic placeholder (4.5 kN·m / 4000 N·m), fixed N·m affix removed and `.ml-moment-unit` CSS removed, sense preserved, list display unchanged. QA EN/AR × both viewports: 4.5 kN·m ↔ 4500 N·m conversion and round-trip, blank stays blank, invalid `abc`/`0`/`-1` show localized error + `aria-invalid` and add nothing; adding 4.5 kN·m shows `M1 4.500 kN·m CCW +`, reactions identical to 4500 N·m (`Rx 0.00 N`, `Ry +14,750.00 N`, `Rn +15,250.00 N`); after add input cleared and selected unit retained; no overlap/clipping in EN/AR at 390/1440.

### - [x] T7.4 — One primary action in Supports & moments tab (`F23 · P3 · H8`)
- **Files:** `ToolsPanel.tsx`, `SupportForm.tsx`, `MomentControls.tsx`, `styles.css`.
- **Do:** De-emphasize one of the two filled primary buttons (“Add support” / “Add moment”): use outline/secondary or segmented sub-modes so only one primary action claims attention at a time.
- **Done when:** At both viewports/EN/AR only one filled primary action is visible in that tab; both “Add” actions remain reachable and clearly labeled.
- **Evidence:** Moment Add button in `MomentControls.tsx` changed `primary-btn` → `outline-btn ml-btn ml-moment-add`; `SupportForm` unchanged as the single filled primary (`Add support`, or `Done` in edit mode); `.ml-moment-add` sizing/focus/touch rules retained; `.outline-btn` cascade wins so no visual-primary styling remains. QA EN/AR × both viewports, add and edit-support modes: exactly 1 visible `.primary-btn` page-wide (`Add support`/`إضافة مسند`, edit `Done`/`تم`); moment Add visible, enabled, keyboard-reachable, aria-label `Add applied moment`/`إضافة عزم مطبق`, classes `outline-btn ml-btn ml-moment-add`.

### - [x] T7.5 — Valid heading outline (`F26 · P3 · H4`)
- **Files:** `src/App.tsx` page headers, `SettingsPage.tsx`, MechLab page headers (`MechLabWorkspace.tsx`, panels), `styles.css` heading styles if needed.
- **Do:** Replace h3 section headings that follow h1 directly with appropriate h2 (or adjust styling so semantic levels stay sequential); audit modal titles and sections.
- **Done when:** Projects, MechLab, Settings, and placeholder pages have sequential heading levels (h1 → h2 → h3) with no visual regression; screen-reader heading navigation is coherent.
- **Evidence:** Heading levels raised for sequential outlines and matching CSS selectors renamed with no declaration changes (`.section-heading h2`, `.module-card h3`, `.modal-head h2`, `.onboarding-card h2`, `.settings-card h2`, `.ml-panel-head h2`, `.ml-canvas-title h2`, plus RTL `:is()` list). Changed: App module card h4→h3, onboarding h3→h2, Overview labs/projects section headings h3→h2, 6 modal titles h3→h2; SettingsPage 3 card titles h3→h2; MechLab panel titles in ToolsPanel/StaticsCanvas/ResultsPanel/EquilibriumPanel h3→h2. QA EN/AR × both viewports: 0 heading-level jumps on Overview (`h1→h2→h2→h3×12→h2`), My Projects, Settings (`h1→h2×3`), MaterialLab placeholder, MechLab (`h1→h2×4`); create/edit/help modal titles are h2 at 20px; visual sizes consistent (section h2 18px, module h3 14.5px, settings h2 16px, panel h2 14px, canvas h2 13.5px); no visual regression in screenshots.

---

## Release gate (after M7)

Run on the completed branch; attach evidence to the relevant task or PR.

- [ ] `pnpm test` passes (including new backup/undo, validation, and pluralization tests).
- [ ] `pnpm build` passes with no TypeScript errors.
- [ ] `src/features/mechlab/engine/**` has zero diff; no solver behavior changes.
- [ ] Browser pass at **1440×900** and **390×844** in **English and Arabic (RTL)** covering:
  - [ ] Overview, My Projects (search/empty/create/edit/delete), Settings (clear/reset/restore), Help modal.
  - [ ] MechLab: initial state, Simply Supported Beam, indeterminate, unstable/unsolvable, Equilibrium pair; all three tool tabs; Clear all/Load example.
  - [ ] MaterialLab placeholder + at least one other placeholder.
  - [ ] Mobile drawer keyboard/touch open-close, modal Escape, toast Undo reachability.
- [ ] Re-run detector/measure as applicable:
  - [ ] `impeccable detect --json src` — record before/after counts; verify functional text/contrast fixes and note remaining intentional advisories.
  - [ ] Browser overlay + `measure align/optical` on the same 5 pages × 2 viewports; confirm no new console errors and no confirmed alignment defects.
- [ ] Keyboard-only smoke test: tab through shell, modals, mobile drawer, and MechLab forms; verify visible focus and no traps.
- [ ] Final diff review: every F1–F26 has a linked completed task or a documented waiver.

---

## Finding → task coverage

| Finding | Sev | Task(s) | Milestone |
|---|---|---|---|
| F1 | P1 | T1.1 | M1 |
| F2 | P1 | T1.2, T1.3 | M1 |
| F3 | P1 | T2.1 | M2 |
| F4 | P1 | T2.2 | M2 |
| F5 | P1 | T3.1, T3.2 | M3 |
| F6 | P1 | T4.1 | M4 |
| F7 | P1 | T4.2 | M4 |
| F8 | P2 | T5.1 | M5 |
| F9 | P2 | T5.2 | M5 |
| F10 | P2 | T4.3 | M4 |
| F11 | P2 | T6.1 | M6 |
| F12 | P2 | T6.2 | M6 |
| F13 | P2 | T6.3 | M6 |
| F14 | P2 | T5.3 | M5 |
| F15 | P2 | T6.4 | M6 |
| F16 | P2 | T7.1 | M7 |
| F17 | P2 | T6.5 | M6 |
| F18 | P2 | T6.6 | M6 |
| F19 | P2 | T6.7 | M6 |
| F20 | P3 | T3.2 | M3 |
| F21 | P3 | T7.2 | M7 |
| F22 | P3 | T7.3 | M7 |
| F23 | P3 | T7.4 | M7 |
| F24 | P3 | T5.4 | M5 |
| F25 | P3 | T4.4 | M4 |
| F26 | P3 | T7.5 | M7 |
