---
name: MECHVERSE
description: "Engineering beyond limits — a bilingual, canvas-first engineering lab suite in midnight steel and arc blue."
colors:
  action-blue: "#218de0"
  action-blue-deep: "#1766ba"
  signal-blue: "#36a5ff"
  arc-blue: "#5bb8ff"
  sky-blue: "#59b5ff"
  focus-blue: "#4aa6ee"
  active-surface: "#142c46"
  active-blue: "#72bdff"
  toggle-active: "#1b3a57"
  toggle-active-border: "#2c5c86"
  toggle-active-text: "#8fd0ff"
  lab-ink: "#090d14"
  sidebar-ink: "#0d131d"
  topbar-ink: "#0b111a"
  panel-ink: "#0e1621"
  raised-ink: "#111b28"
  panel-top: "#0f1925"
  panel-head-top: "#121d2c"
  well-ink: "#0a121c"
  stage-core: "#0d1a29"
  hairline: "#202d3d"
  panel-border: "#202e3f"
  input-border: "#27374b"
  strong-border: "#2a394d"
  ink-50: "#edf3fa"
  ink-100: "#e8edf5"
  ink-200: "#cfdbe9"
  ink-300: "#aab8ca"
  ink-400: "#8998ab"
  ink-500: "#66758a"
  on-accent: "#ffffff"
  glass-ink: "#0a131ecc"
  glass-text: "#d5e3f1"
  verified-mint: "#8be7bb"
  verified-dot: "#36d69a"
  caution-amber: "#ffd48a"
  fault-rose: "#ff9eab"
  resultant-rose: "#ff7f96"
  reaction-orange: "#ff9f43"
  moment-gold: "#f6c453"
  load-lime: "#b7e36b"
  support-steel: "#9db9d6"
typography:
  display:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "33px"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-1px"
  headline:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "30px"
    fontWeight: 720
    letterSpacing: "-0.8px"
  title:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "18px"
    fontWeight: 700
    letterSpacing: "-0.2px"
  body:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "10.5px"
    fontWeight: 750
    letterSpacing: "1.5px"
  micro-label:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "8.5px"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "0.8px"
  mono:
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
    fontSize: "8.5px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
rounded:
  xs: "4px"
  sm: "6px"
  md: "7px"
  lg: "8px"
  xl: "9px"
  2xl: "11px"
  3xl: "13px"
  pill: "999px"
spacing:
  3xs: "2px"
  2xs: "4px"
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "38px"
components:
  button-primary:
    backgroundColor: "{colors.action-blue}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
  button-outline:
    backgroundColor: "{colors.raised-ink}"
    textColor: "{colors.ink-300}"
    rounded: "{rounded.md}"
    padding: "8px 11px"
  input:
    backgroundColor: "{colors.well-ink}"
    textColor: "{colors.ink-100}"
    rounded: "{rounded.md}"
    padding: "8px 10px"
  select:
    backgroundColor: "{colors.raised-ink}"
    textColor: "{colors.ink-200}"
    rounded: "{rounded.md}"
    padding: "0 30px 0 31px"
    height: "34px"
  card:
    backgroundColor: "{colors.panel-ink}"
    textColor: "{colors.ink-100}"
    rounded: "{rounded.xl}"
    padding: "14px 16px"
  instrument-panel:
    backgroundColor: "{colors.panel-top}"
    textColor: "{colors.ink-50}"
    rounded: "{rounded.2xl}"
  nav-item-active:
    backgroundColor: "{colors.active-surface}"
    textColor: "{colors.active-blue}"
    rounded: "{rounded.lg}"
    padding: "10px"
  canvas-chip-glass:
    backgroundColor: "{colors.glass-ink}"
    textColor: "{colors.glass-text}"
    rounded: "{rounded.md}"
    padding: "6px 10px"
---

# Design System: MECHVERSE

## Overview

**Creative North Star: "The Night-Lab Workbench"**

MECHVERSE is a night-lab workbench run with mission-control clarity: a deep-ink drafting surface where forces, supports and reactions sit on an annotated grid, flanked by luminous instrument readouts that report the state of the system without decoration. The mood is sharp, kinetic and technical — glowing status lights, high-contrast numbers and live verification checks make the workspace feel like working instrumentation rather than a textbook exercise or a marketing page.

The visual philosophy is legible first: confidence comes from exact numbers, honest states and visible verification, not ornament. Depth is layered with ambient shadows, and the chrome reads like a glass cockpit — translucent ink overlays float over the canvas while the instrument panels around it stay crisp, bordered and compact. Confirmed rejections: flat textbook blandness and soft pastel SaaS styling; no light-mode dashboards, pastel gradients or glossy consumer-app gloss.

**Key Characteristics:**
- Deep ink and navy surfaces (`#090d14`, `#0d131d`, `#0e1621`) separated by hairline borders (`#202d3d`, `#202e3f`) and thin top-to-bottom panel gradients.
- One signal-blue action family (`#218de0` → `#1766ba`, `#36a5ff`) for action, selection, focus and live state; status tones and canvas use-colors carry meaning only.
- Dual-scale typography: 25–33px tight-tracked page headings over 8–10.5px tracked uppercase instrument micro-labels.
- Glass-cockpit overlays: translucent ink chips over the canvas (`#0a131ecc`, `backdrop-filter: blur(7px)`) and blurred modal scrims.
- Ambient shadows and luminous glow reserved for floating layers, live/verified dots and selected vectors.
- Bilingual by construction: Arabic (RTL) mirrors the shell and resets all positive tracking to 0; the canvas stays LTR and numeric.

## Colors

Midnight Steel & Arc Blue: midnight-ink grounds, layered steel-navy panels, a single signal-blue action family, and semantic use-colors that keep every mechanical quantity instantly distinguishable.

### Primary

- **Action Blue** (`#218de0` → `#1766ba`): the only filled-action color; primary and hero buttons use a 135° gradient with a `#3199ed` border (`#218de0` start, `#1766ba` end).
- **Signal Blue** (`#36a5ff`): active navigation rail (2px inset bar) and the interface's selected/live signal.
- **Arc Blue** (`#5bb8ff`): the default force vector color (`FORCE_COLORS[0]`), canvas icon tint and the light-blue accent family used inside readouts.
- **Sky Blue** (`#59b5ff`): eyebrows and section kickers, help icon and callout accents; `#4baeff` highlights "VERSE" in the brand wordmark and `#65baff` sets text-button links.
- **Focus Blue** (`#4aa6ee`): 2px `outline` with `1px` offset on declared `:focus-visible` controls.
- **Active Surfaces**: active nav item `#142c46` with `#72bdff` text and `inset 2px 0 #36a5ff`; active segmented options `#1b3a57` with `#8fd0ff` text and `inset 0 0 0 1px #2c5c86`.

### Neutral

- **Lab Ink** (`#090d14`): root and app-shell ground and the browser `theme-color`.
- **Sidebar Slate** (`#0d131d`) and **Topbar Ink** (`#0b111a`): fixed shell chrome, each separated by a 1px hairline (`#1c2736` sidebar, `#1b2634` topbar).
- **Night Panel** (`#0e1621`): shell cards, tables, settings cards, onboarding card and project bar.
- **Raised Ink** (`#111b28`): outline buttons, select fields, table headers and method blocks.
- **Panel Gradient** (`#0f1925` → `#0d151f`) and **Panel Head Gradient** (`#121d2c` → `#0f1824`): every MechLab panel and canvas header.
- **Well Ink** (`#0a121c`): recessed inputs, segmented-toggle tracks, code and equation blocks; stage base.
- **Stage Core** (`#0d1a29` → `#0a121c` → `#080e16`): radial canvas stage (`120% 90% at 50% 40%`).
- **Hairline Border** (`#202d3d`; panels `#202e3f`), **Input Border** (`#27374b`) and **Strong Border** (`#2a394d`): 1px borders define every panel edge.
- **Ink 50** (`#edf3fa`): panel titles; **Ink 100** (`#e8edf5`): body text; **Ink 200** (`#cfdbe9`): select and list values; **Ink 300** (`#aab8ca`): outline buttons and settings rows; **Ink 400** (`#8998ab`): muted copy; **Ink 500** (`#66758a`): tracked labels, hints and secondary metadata. Placeholder text falls to `#53667c`.
- **On Accent** (`#ffffff`): text on filled action buttons.
- **Glass Ink** (`#0a131ecc`) and **Glass Text** (`#d5e3f1`): translucent canvas chips; coordinates use `#0a131eb3` with `#8ea6bf` text.

### Secondary

- **Verified Mint** (`#8be7bb`): "good"/"pass" text and icons with `#102e25` fill and `#225a45` border. Solid live dots use `#36d69a` (glow `0 0 10px #36d69a88`), `#4ed9a2` or `#56d6a2`; the "In progress" pill is `#51d5a0` on `#153329`.
- **Caution Amber** (`#ffd48a`): warning and indeterminate text with `#32260f` fill and `#5c451d` border; callout copy is `#f0c27a` on `#221b11`/`#2a2113` with a `#4b3a1e` border; the "Draft" pill is `#e8bd71` on `#352b1b`.
- **Fault Rose** (`#ff9eab`): danger and fail text with `#2c161b` fill and `#5a2a32` border; form errors use `#f08b98`; invalid inputs use a `#b4545f` border and `0 0 0 2px #b4545f22` ring.
- **Idle Slate** (`#9aacc0` on `#141f2c`, border `#27384a`): idle/no-result badges and neutral chips.

### Tertiary

- **Resultant Rose** (`#ff7f96`): canvas resultants — dashed vector (`2.6px`, dash `8 5`), name `#ff8ea2`, detail `#ffd0d8` — and the default canvas chip dot.
- **Reaction Orange** (`#ff9f43`): calculated support reactions — dashed arrows (`2.3px`, dash `6 3.5`) and labels `#ffb866`; reaction moment arcs are `#ffd166` with `#ffe08a` labels; reaction letter tiles are `#ffb866` on `#2b1d0f` with a `#6a4821` border.
- **Moment Gold** (`#f6c453`): applied free moments on the canvas (arcs and italic labels); equilibrium moment chips are `#f6d48e` on `#2a2113` with a `#4b3a1e` border.
- **Load Lime** (`#b7e36b`): distributed loads and their equivalent-resultant cards; the wider family is `#b7e36b`, `#d6d267`, `#8fe1a0`, `#e7c777`, and the equilibrium panel uses a `#d6ef9e` chip on `#1e2a13`/`#3f5222`.
- **Support Steel** (`#9db9d6`): ideal-support symbols and labels; support bodies fill `#102033`.
- **Force Palette** (in order): `#5bb8ff`, `#5ce0bd`, `#c2a8ff`, `#f5b65c`, `#f28fc9`, `#8fd16a`, `#67d8e8`, `#ff9b7a` — shared by force vectors, list swatches and table dots.
- **Grid & Axes**: grid lines `#1a2b3e` (opacity `0.62`; major `#213850` at `0.78`), axes `#547191`, arrowheads `#6b8caf`, tick labels `#647d98`, axis names `#8aa5c0`, label halos `#08101a`.

### Named Rules

**The Signal Blue Rule.** Blue is the interface's own voice — action, selection, focus, live state — while status tones and canvas use-colors are never used as decoration; if a surface is blue, the user can click it, focus it or read it as live.

**The Use-Color Rule.** Every mechanical quantity owns one fixed color family everywhere it appears (canvas, list, table, readout): forces from the 8-slot palette, distributed loads lime, resultants rose, reactions orange, applied moments gold, supports steel. Never assign these colors to generic UI accents.

**The Honest State Rule.** Mint, amber and rose appear only to report an actual verification state (verified/pass, warning/indeterminate, fault/unphysical); idle or unknown states stay neutral slate, and no state is signalled by color alone — every colored state carries a label or icon.

## Typography

**Display / Body / Label-Mono Fonts:** Inter (`Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`) carries every role — headings, UI copy, data and labels. Arabic switches the stack to `Inter, "Noto Sans Arabic", "Cairo", "Dubai", "Segoe UI", Tahoma, "Geeza Pro", system-ui, sans-serif` via `html[lang="ar"]`. Formulas and equations use `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`.

### Hierarchy

- **Display** (700 weight, 33px, line-height 1.12, letter-spacing −1px): Overview hero headline (`hero-content h2`; 28px at ≤760px). The resultant value is its numeric echo: 31px, 730 weight, line-height 1.05, letter-spacing −1px.
- **Headline** (720 weight, 30px, letter-spacing −0.8px): page titles (`welcome-row h1`, 26px at ≤760px); the MechLab page title is 25px at −0.7px (`ml-header-copy h1`, 22px at ≤760px); the placeholder title is 32px.
- **Title** (650–700 weight, 13.5–20px, letter-spacing −0.1 to −0.4px): section headings 18px; modal and equilibrium hero titles 20px; panel headings 14px/660; canvas title 13.5px/650; readout values 12.5–17px/680–700.
- **Body** (400 weight, 14px, line-height 1.55–1.6): `.muted` and hero copy at 14px; settings and project copy 12.5px; MechLab explanatory copy 9.5–11.5px (line-height 1.5–1.65).
- **Label** (750–800 weight, 10.5–11px, letter-spacing 1.5–1.55px): eyebrows and section kickers 11px/800 (kickers render at 10.5px); nav labels 10.5px/750/1.5px; brand subtitle 9.5px/1.55px.
- **Micro-label** (650–750 weight, 8–10px, letter-spacing 0.4–1.3px, uppercase): MechLab panel badges 8px/700/0.8px; subheads 8.5px/750/1.1px; stat labels 8–8.5px/700/0.8px; table headers 8px/700/0.6px; form labels 10px/600.
- **Mono** (400 weight, 8.5–9px, line-height 1.5–1.6): formulas, equations and method code in `#a8c6e2` on `#0a121b` with `#1c2b3c` borders.

### Named Rules

**The Dual-Scale Rule.** Typography lives on two poles — expressive page headings at 25–33px with tight negative tracking, and dense instrument micro-type at 8–10.5px; MechLab panel content stays in the 8–14px band, and only hero readouts may rise to 20–31px.

**The Cursive Tracking Rule.** Positive letter-spacing belongs to Latin uppercase micro-labels only. Under `html[dir="rtl"]` every tracked label, heading and data string resets `letter-spacing` to `0`, because tracking breaks Arabic cursive joining; Latin and numeric technical strings keep LTR isolation.

**The Tabular Rule.** Every number that can change — inputs, readout values, table cells, ticks, coordinates and chips — sets `font-variant-numeric: tabular-nums` so digits do not jitter as the canvas updates.

## Layout

The shell is a fixed left sidebar (`254px`, `#0d131d`) beside a scrolling workspace with a `67px` topbar (`#0b111a`). The sidebar narrows to `225px` at ≤1050px and becomes a `270px` off-canvas drawer (with a `#02060bbd` scrim) at ≤760px, where the topbar drops to `58px`. Main content offsets the sidebar with `margin-left: 254px` (`225px` at ≤1050px, `0` at ≤760px). In Arabic RTL the sidebar mirrors to the right edge (`inset: 0 0 0 auto`, `border-left`, `margin-right`).

`page-content` centers content at `max-width: 1450px` with `padding: 35px 38px 20px` (`28px 25px` at ≤1050px, `24px 16px` at ≤760px); the MechLab page swaps to `max-width: 1780px`. Overview stacks a `255px`-minimum hero panel (radial `#12355a → #10243a → #101b2a → #101823`, 32px masked grid), a 3-column stats row and a 3-column module grid (`2` columns at ≤1050px and ≤760px, `1` at ≤390px). Sections are separated by `31px` top margins; cards sit on `13–16px` padding.

MechLab is a three-column engineering workspace: `276px minmax(0, 1fr) 372px` with a `13px` gap — tools (left), interactive canvas (centre), results (right). At ≤1340px it collapses to `272px minmax(0, 1fr)` with results spanning the full width below; at ≤900px everything stacks in one column. The canvas stage is `600px` tall (`540px` at ≤1340px, `450px` at ≤900px, `410px` at ≤760px, `370px` at ≤520px). The tools panel uses a three-track tab grid (`minmax(0, auto) minmax(0, 1fr) minmax(0, auto)`); forms are single-column with `12px` gaps; paired coordinate fields use a `1fr 1fr` grid at an `8px` gap.

The project table is a `2fr 1fr 1.2fr 1fr 64px` grid with a `10px` gap and `11px 15px` rows; at ≤760px each row becomes a two-line card (`minmax(0, 1fr) auto 64px`) and the table head is hidden. Spacing rhythm inside panels follows `2 / 4 / 6 / 8 / 12 / 14 / 16 / 18px`; page-level padding uses `24 / 25 / 28 / 35 / 38px`.

Observed breakpoints: `1340px`, `1050px`, `900px`, `760px`, `520px`, `390px`, plus `@media (pointer: coarse)` (16px inputs, 34px icon actions) and `prefers-reduced-motion: reduce` (MechLab transitions off). All layout rules are plain CSS classes in `src/styles.css`; Tailwind v4 is installed but no utility classes or `tailwind.config` theme are used.

## Elevation & Depth

Depth is layered and ambient. Surfaces stack in a fixed tonal order — Lab Ink (`#090d14`) → Sidebar Slate / Topbar Ink → Night Panel (`#0e1621`) → Raised Ink (`#111b28`) and Panel Gradients (`#0f1925 → #0d151f`) → Well Ink (`#0a121c`) for recessed inputs. A 1px hairline border, not a heavy shadow, separates every layer. Ambient shadows are the preferred separation device for floating or raised elements: they are soft, generously blurred and sometimes tinted (brand mark, primary buttons, orbit core, modal, toast). Glass overlays sit above the canvas with translucent ink and backdrop blur.

**Shadow Vocabulary**
- Brand mark: `0 5px 22px #147bd533` — brand-mark tile.
- Primary button: `0 5px 18px #147bd522` — primary and hero buttons.
- Orbit core: `0 0 45px #2c9be955, inset 0 0 20px #58baff22` — hero illustration core.
- Modal: `0 20px 80px #0009` — dialog on a dimmed scrim.
- Toast: `0 10px 30px #0006` — bottom-corner status toast.
- Live/state glow: `0 0 8px`–`0 0 10px` of the state color (`#36d69a88`, `#4ed9a2`, `#56d6a2`, `#ff7f96`, `#f6c453`) on 5–6px dots.
- Selected vector: `drop-shadow(0 0 5px var(--force-color))` on the selected force shaft.
- Glass: `backdrop-filter: blur(7px)` canvas chip (`#0a131ecc`), `blur(6px)` coordinate readout (`#0a131eb3`), `blur(5px)` modal scrim (`#02060bc9`).

### Named Rules

**The Glow-Means-State Rule.** Luminous glow is never decorative: it appears only on live/verified dots, selected vectors and the brand mark. If an element glows, it is live, selected or the brand.

**The Ambient-First Rule.** Elevation uses soft ambient shadows and tonal layering, never hard structural drop shadows or bevels; the deepest shadow in the system belongs to the modal (`0 20px 80px #0009`) and the toast (`0 10px 30px #0006`).

## Shapes

Corners are modest and instrument-like: small tags and inline code sit at `4–5px`, icon buttons and chips at `6px`, inputs and buttons at `7px`, nav items and list rows at `8px`, cards and readout tiles at `9px`, MechLab panels and the brand mark at `11px`, and only the hero panel and modal reach `13px`. Avatars and icon tiles use `6–9px`; the hero orbit core is `22px` and the placeholder icon `17px`. Status pills are fully round (`999px`), as are dots and 6px legend swatches.

Form language is rectangular and hairline-bordered. Status, selection and emphasis use 2px inset bars: the active nav item (`inset 2px 0 #36a5ff`, mirrored in RTL), selected force rows (`inset 2px 0 var(--force-color)`), selected distributed-result cards (`inset 2px 0 var(--dl-color)`) and the active tool tab's 2px `#4aa6ee` underline. Dashed strokes mark derived, placeholder or secondary geometry: empty states and list placeholders use a dashed `1px #24364a` border, support selection uses a dashed `4 3` outline, calculated reactions use dashed `6 3.5` shafts, resultants use dashed `8 5`, and reaction moment arcs use dashed `4 2.5`.

Radii for panels, cards and controls stay inside the `4–13px` band; only status pills and dots (`999px`), the orbit core (`22px`) and the placeholder icon (`17px`) leave it. No sharp 0px boxes, no 16px+ rounded cards.

## Components

Components read as glass-cockpit overlays on precision instrument panels: opaque, hairline-bordered panels carry dense readouts, while anything that floats over the canvas or dims it turns to translucent ink with backdrop blur. Every interactive element has a clear hover, focus-visible, active and disabled state.

### Buttons

- **Primary** (`.primary-btn`, `.hero-btn`): `linear-gradient(135deg, #218de0, #1766ba)` fill, `1px solid #3199ed`, white text, `7px` radius, `10px 14px` padding, `13px`/650 type, `8px` icon gap and ambient `0 5px 18px #147bd522`; hover `filter: brightness(1.12)`; disabled `opacity: .45` with `not-allowed`. The hero variant in the Overview panel is tighter (`9px 12px` padding, `12px` type). Primary buttons inside `.ml-form` take the `2px solid #4aa6ee` focus-visible outline at `1px` offset.
- **Outline** (`.outline-btn`): `#111b28` fill, `1px solid #2a394d`, `#aab8ca` text, `7px` radius, `8px 11px` padding, `12px` type and `7px` icon gap; hover border `#4b83ad` with `#e4edf7` text; disabled `opacity: .45`. In the project toolbar at ≤390px the label collapses (`font-size: 0`, `9px` padding) leaving the icon; settings actions stack full-width at ≤390px.
- **Text button** (`.text-btn`, help-card button): borderless `#65baff` `12px` label with a trailing arrow icon and no padding.
- **Icon action** (`.icon-btn`): transparent, `#8998ab`, `7px` padding, `7px` radius; hover `#1b2939` on `#e6edf7`. MechLab's `.ml-icon-action` is a `28px` square (`32px` at ≤760px, `34px` on coarse pointers), `6px` radius, `#7f93aa`; hover `#1b2c3f`/`#e7f0fa`; danger hover `#331c22`/`#ff98a5`; pressed `#173550`/`#8fd2ff`; focus-visible `2px solid #4aa6ee`.
- **Row action** (`.row-action`): borderless `#73859a` icon button with `5px` padding at the end of a project row.

### Inputs & Form Controls

- **Numeric/text input** (`.ml-input`): `#0a121c` well, `1px solid #27374b`, `7px` radius, `8px 10px` padding, `12px`/550 `#eef4fa`, `tabular-nums`, `unicode-bidi: plaintext`; placeholder `#53667c`/450; hover border `#35516d`; focus border `#3e9ee4` plus `0 0 0 2px #3e9ee42e`; invalid border `#b4545f` plus `0 0 0 2px #b4545f22`. Affix inputs add `padding-right: 30px` with an absolute suffix at `right: 11px` in `#7b8fa6`/11px; coarse pointers raise input type to `16px`.
- **Modal input** (`.modal-input`): full-width `#0b121c`, `1px solid #2b3b50`, `7px` radius, `11px` padding, `14px` `#eaf1f8`; focus border `#3e9ee4`; modal selects reuse it with `cursor: pointer`.
- **Select** (`.ml-select-wrap select`): `#111b28`, `1px solid #2a394d`, `7px` radius, `34px` tall, `0 30px 0 31px` padding around a left icon (`#6ea9d8`) and right chevron (`#7c8da3`), `10.5px`/550 `#cfdbe9`; hover border `#3d6d94`; focus-visible `2px solid #4aa6ee`; RTL swaps icon sides and padding.
- **Labels, hints, errors**: label `10px`/600 `#bccbdb`; hint `8.5px` `#6c7f96`; error `9px` `#f08b98`; form warning `9px`/1.45 `#f0c27a` on `#2a2113` with `#4b3a1e` border and `7px 9px` padding.
- **Segmented toggles** (`.ml-unit-toggle`, `.ml-type-toggle`, `.lang-toggle`): `#0a121c` track, `1px solid #263549`, `6px` radius, `2px` padding; options `9px`/700 `#7f92a8` in `4px` radius; hover `#dbe7f3`; active `#1b3a57` fill, `#8fd0ff` text, `inset 0 0 0 1px #2c5c86`; language options are `11px`/700; focus-visible ring `#4aa6ee`. Segmented tracks stay `direction: ltr`.
- **Edit banner** (`.ml-edit-banner`): `#101e2c` fill, `#21384f` border, `7px` radius, `8px 9px` padding, `9.5px`/1.45 `#a9c2d9`, with a 7px dot colored by the entity's `--force-color`.

### Panels & Cards

- **Instrument panel** (`.ml-panel`): `linear-gradient(180deg, #0f1925 0%, #0d151f 100%)`, `1px solid #202e3f`, `11px` radius. Head (`.ml-panel-head`): `linear-gradient(180deg, #121d2c, #0f1824)`, bottom border `#1b2837`, `14px 15px 12px` padding, kicker `#5cb4fb`, title `14px`/660 `#edf3fa`. The canvas header (`.ml-canvas-head`) matches with `10px 13px` padding and a 30px icon tile (`#14304a` fill, `#6dc0ff`, `1px solid #214667`, `8px` radius).
- **Badges** (`.ml-badge`): `#131f2d` fill, `1px solid #26374b`, `5px` radius, `4px 7px` padding, `8px`/700/0.8px uppercase `#8fa3ba`; `.is-live` switches to `#102435`/`#255272`/`#82e2ff` with a glowing `#56d6a2` dot.
- **Shell cards** (`.stat-card`, `.module-card`, `.settings-card`, `.onboarding-card`): `#0e1621`, `1px solid #202d3d`, `9px` radius, `14px 16px` (stat) or `16px 18px` (settings, onboarding) padding. Module-card hover: border `#397eaf`, `translateY(-2px)`, fill `#111d2b`; unavailable modules stay at `opacity: .72` and show "coming soon" with a `#55667c` dot. Module icon tiles are `34px`, `9px` radius, tone-on-tone per lab: blue `#163653`/`#65bdff`, violet `#282044`/`#b29bff`, cyan `#12353c`/`#64d8d2`, amber `#3a2c19`/`#edb967`, green `#18352c`/`#6ed4a1`, pink `#3b2338`/`#e88dcc`; the module index is `10px` `#566980` in the top corner.
- **Hero panel** (`.hero-panel`): radial gradient (`ellipse at 75% 45%`; RTL `at 25% 45%`), `1px solid #24415d`, `13px` radius, `min-height: 255px`, `27px 30px 52px` padding; masked `32px` grid `#8dbbe80a`; footer strip `9px`/1px tracking `#8097b0` above a `#ffffff15` top border. Orbit illustration rings use `#4da8ed44`/`#5ac9e333` with `#6bc8ff`, `#5ce0bd` and `#9c8bff` nodes.
- **Project table** (`.project-table`): `#0e1621`, `1px solid #202d3d`, `9px` radius; head `#111b28` `10px`/1px tracking `#687b91`; rows `12px` `#93a2b5` with `#1d2938` separators; project name `14px`/600 `#dbe4ef`; file icon `29px` tile `#142b40`/`#5eb6f6` at `7px` radius; status pills `4px` radius `10.5px` — In progress `#51d5a0` on `#153329`, Draft `#e8bd71` on `#352b1b`; workspace badge `9.5px`/650 `#6fd3a4` on `#123126`, `1px solid #1f513c`, `4px` radius.

### Readouts, Status & Chips

- **Result hero** (`.ml-result-hero`): `radial-gradient(120% 150% at 100% 0%, #173451 0%, #101d2d 52%, #0d1622 100%)`, `1px solid #22364d`, `10px` radius, `13px 14px 12px` padding; the zero variant shifts to teal (`#143836 → #0f2127 → #0c1720`, border `#274a4d`) and idle is a flat `linear-gradient(160deg, #101a27, #0c141e)`. Label `8.5px`/750/1.2px uppercase `#7fa5c8`; value `31px`/730/−1px `#f4f9ff` with a `12px` unit; sub `10px` `#93aac2`; note `9.5px`/1.55 `#8fa7c0` above `#ffffff12`. Equilibrium hero (`.ml-eq-hero`) shares the geometry with state variants: good (`#143836 → #0f2127 → #0c1720`, border `#274a4d`), warn (`#3a2c14 → #1f1b12 → #12151a`, border `#54421e`), danger (`#3d1c25 → #22151c → #130f15`, border `#5a2d36`), idle flat; title `20px`/720/−0.4px tinted per state (`#d9f6e9`, `#ffe2a8`, `#ffc2cb`).
- **Status pills and chips** (`.ml-status`, `.ml-eq-pass`, `.ml-sense-chip`): `8–8.5px`/700; `.ml-status` is `999px` round with `3px 7px` padding, chips use `4px` radius. State pairs: good/pass `#8be7bb` on `#102e25`/`#225a45`; warn `#ffd48a` on `#32260f`/`#5c451d`; danger/fail `#ff9eab` on `#2c161b`/`#5a2a32`; idle `#9aacc0` on `#141f2c`/`#27384a`; resultant `#8fd0ff` on `#11304a`/`#255a82`; couple `#ffd48a` on `#32260f`/`#5c451d`; equilibrium `#8be7bb` on `#102e25`/`#225a45`. Moment-sense chips: CCW `#ffd68f` on `#2e2411`/`#54421e`, CW `#9fc7ff` on `#12263f`/`#27486c`, zero `#8ea4ba` on `#131f2c`/`#27394c`.
- **Readout tiles** (`.ml-stat`, `.ml-eq-stat`, `.ml-rx-tile`, `.ml-dl-result-grid > div`, `.ml-loa`): `#0c151f` (nested `#0a131e`) on `1px solid #1f2e40` (`#1b2c40` nested), `8–9px` radius, `7–10px` padding; labels `7.5–8.5px`/700/0.4–0.8px uppercase `#7c93ab`/`#7990a9`; values `12.5–17px`/680–700 `#e7f1fb`, tabular. Amber reaction values are `#ffd9a8`; reaction letter tiles are `#ffb866` on `#2b1d0f` with a `#6a4821` border.
- **Canvas glass chip** (`.ml-canvas-chip`) and **coordinate readout** (`.ml-canvas-coords`): translucent ink over the stage — the chip uses `#0a131ecc`, `1px solid #24374d`, `7px` radius, `6px 10px` padding, `10px`/600 `#d5e3f1` and `backdrop-filter: blur(7px)`; coordinates use `#0a131eb3`, `1px solid #1f3044`, `6px` radius, `5px 9px` padding, `9px` `#8ea6bf` and `blur(6px)`. Both are `tabular-nums` and non-interactive (`pointer-events: none`). Chip dot states: default `#ff7f96`, `.is-zero` `#56d6a2`, `.is-warn` `#f6c453`, `.is-danger` `#ff7f96`, each with a `0 0 8px` glow.
- **Dashed empty states** (`.ml-list-empty`, `.ml-table-empty`): `1px dashed #24364a` border, `8px` radius, `9.5–11px` copy in `#7288a0`/`#a8b9cc`.

### Navigation & Tabs

- **Sidebar**: `254px` fixed `#0d131d` with a `1px solid #1c2736` right border (left in RTL), `24px 16px 16px` padding. Brand mark `37px`, `11px` radius, `linear-gradient(145deg, #1d9bf0, #1764c0)`, `0 5px 22px #147bd533`; wordmark `17px`/850/1.6px `#f5f8fc` with `#4baeff` "VERSE"; subtitle `9.5px`/1.55px `#748399`. Workspace switch `#121c29`, `1px solid #243246`, `10px` radius, `11px` padding, `31px` avatar `#17365a`/`#71baff`. Nav labels `10.5px`/750/1.5px `#66758a`; items `14px` `#91a0b4`, `10px` padding, `8px` radius, `12px` gap; hover `#152235`/`#e5edf8`; active `#142c46`/`#72bdff` with `inset 2px 0 #36a5ff`; count badge `#24374d`, `2px 7px` padding, `5px` radius, `11px`. Help card uses `linear-gradient(145deg, #14263a, #111b29)` with `1px solid #24384f`, `10px` radius, `14px` padding; user row top border `#202c3b`.
- **Topbar**: `67px` `#0b111a`, bottom border `#1b2634`, `0 38px` padding (`0 25px` at ≤1050px, `0 16px` at ≤760px); breadcrumb `13px` `#718096` with `#d8e1ed`/600 for the current page; system status `12px` `#8d9db0` with a 6px `#36d69a` dot glowing `0 0 10px #36d69a88`; avatars `31px` `#17365a`/`#71baff`/750. The language toggle lives here and in Settings.
- **MechLab tool tabs** (`.ml-tool-tab`): three-track tab grid (`minmax(0, auto) minmax(0, 1fr) minmax(0, auto)`), `#0d1621` strip with a `#1b2837` bottom border; tab `9.5px`/650 `#7f93aa`, `8px 5px 9px` padding, `7px 7px 0 0` radius; hover `#d7e5f4` on `#101d2b`; active `#eaf4ff` on `#0f1b29` with `1px solid #22364c` (bottom open) and a 2px `#4aa6ee` underline; count badge `#172536`, `1px 5px` padding, `4px` radius, `8px`, active `#102a40`/`#2a5378` with `#8fd0ff` text; focus-visible `2px solid #4aa6ee`.

### Signature Component: The Statics Canvas

The canvas is the product's centre of gravity: a glass-cockpit instrument over a dark drafting grid. The stage (`.ml-canvas-stage`) uses `radial-gradient(120% 90% at 50% 40%, #0d1a29 0%, #0a121c 62%, #080e16 100%)`, stays `direction: ltr` in both languages, sets `touch-action: none` and switches from `cursor: grab` to `grabbing` while panning. Grid lines are `#1a2b3e` at `0.62` opacity (major `#213850` at `0.78`), axes `#547191` at `1.35px`, arrowheads `#6b8caf`, tick labels `#647d98`/9px, origin label italic `#9bb3cb`/10px/700.

- **Force vectors**: 2.4px round-cap shafts in `--force-color` with filled arrowheads, 16px transparent hit strokes, selected shafts at 3.2px with `drop-shadow(0 0 5px var(--force-color))`. Labels: name 11px/750 in the force color, detail 9.5px/500 `#c7d6e6`, both with a `3.2px` `#08101a` halo (`paint-order: stroke`). Handles: `#0a121c` ring stroked in `var(--force-color)` at 1.2px with a `#f2f8ff` dot stroked at 2.4px; tip rings are dashed `3 3` at `0.18` fill.
- **Distributed loads**: `1.3px` envelope in `--dl-color` at `0.13` fill, `1.6px` baseline, `1.4px` shafts with `#08101a` 0.5px arrowheads; selected envelopes jump to `0.24` fill and `2px` stroke; labels 10px/750 with a `3px` `#08101a` halo.
- **Supports and reactions**: bodies fill `#102033` with a `1.6px` stroke in `--support-color`, hatch lines `#6f8ba7`/1.2px, `2.2px` ground lines, `#0c141e` wheels and hinges. Selected supports fill `#16324d`, stroke `#8fd0ff`, tint labels `#bfe4ff` and wrap in a dashed `4 3` `#5bb8ff` box on `#5bb8ff12`; hit areas are transparent with a grab cursor. Calculated reactions draw `#ff9f43` dashed `6 3.5` shafts at 2.3px with `#ffb866`/9.5px/700 labels; fixed-support reaction moment arcs are `#ffd166` dashed `4 2.5`.
- **Resultants and applied moments**: resultants draw `#ff7f96` dashed `8 5` shafts at 2.6px with `#ff8ea2`/11px/800 names and `#ffd0d8`/9.5px/550 detail; applied free moments draw `#f6c453` arcs at 1.6px/0.92 opacity with italic 10px/700 labels (and are listed in panels, not repeated in the legend as interactive items).
- **Legend and overlays**: legend items are `9px`/600 `#93a8be` with 12×3px swatches (`#edf6ff` when active; dashed reactions use `repeating-linear-gradient(90deg, #ff9f43 0 4px, transparent 4px 7px)`), the hint is `8.5px` `#5f748b`, and the empty state is `#7c93ac` with a `#c2d3e4` strong line. The status chip (top-left; top-right in RTL) and coordinate readout (bottom-right; bottom-left in RTL) are the glass overlays defined above.

### Overlays: Modals, Toast & Onboarding

- **Modal**: scrim `#02060bc9` with `backdrop-filter: blur(5px)`, `z-index: 40`, `20px` padding; dialog `min(440px, 100%)` wide, `#101a27`, `1px solid #2b3c52`, `13px` radius, `22px` padding, `0 20px 80px #0009`, `max-height: calc(100vh - 40px)` with scroll, `color-scheme: dark`. Head margin-bottom `22px`; kicker plus a `20px` title; note `11.5px` `#74869c`; actions flex-end with wrap, `8px` gap and `23px` top margin. Dismiss via backdrop click, Escape or the close icon button.
- **Toast**: fixed `right: 24px; bottom: 24px` (`left: 24px` in RTL), `z-index: 60`, `#142a25` fill, `1px solid #28644f`, `#a8efd1` text, `8px` radius, `11px 13px` padding, `12.5px` type and `0 10px 30px #0006`; the action button uses `#1d4a3a` on a `#2f7a5f` border with `#d5f7e6`/11.5px/700 text and `4px 9px` padding. Toasts auto-dismiss after 3.2s, pausing on hover/focus; the empty live region is visually hidden.
- **Onboarding, help and placeholders**: the onboarding card uses `16px 18px` padding with a 3-column step grid (`1` column at ≤760px) and 24px numbered tiles `#142b40`/`#5eb6f6` at `7px` radius; help steps reuse the tile. The placeholder page centers a 64px icon tile `#142c43` on `1px solid #2a5275` with a `17px` radius and `#68bdff` icon; capability chips are `#101a27` on `1px solid #26384d` with `6px` radius and `#54b9ff` bullets.

## Do's and Don'ts

### Do:

- **Do** anchor every screen on Lab Ink (`#090d14`) with Night Panel (`#0e1621`) or the Panel Gradient (`#0f1925 → #0d151f`) and a 1px hairline border (`#202d3d` / `#202e3f`).
- **Do** keep one filled primary action per view using the Action Blue gradient (`#218de0 → #1766ba`, border `#3199ed`, radius `7px`); everything secondary is an outline button (`#111b28`, border `#2a394d`, text `#aab8ca`).
- **Do** use the exact entity colors for mechanical quantities — forces from `FORCE_COLORS` starting at `#5bb8ff`, distributed loads `#b7e36b`, resultants `#ff7f96`, reactions `#ff9f43`, applied moments `#f6c453`, supports `#9db9d6`.
- **Do** pair every state color with a label or icon (`is-good`, `is-warn`, `is-danger`, `is-idle`) and render numbers with `font-variant-numeric: tabular-nums`.
- **Do** keep MechLab type dense (`8–14px`) with uppercase, tracked micro-labels (`0.4–1.55px`) in Latin, and reset `letter-spacing` to `0` under `html[dir="rtl"]`.
- **Do** use glass overlays only where something floats over the canvas or the page: `#0a131ecc` + `blur(7px)` for canvas chips, `#0a131eb3` + `blur(6px)` for the coordinate readout, `#02060bc9` + `blur(5px)` for modal scrims.
- **Do** keep elevation ambient and layered: tonal steps and hairline borders first, soft ambient shadows (`0 5px 18px #147bd522`, `0 20px 80px #0009`, `0 10px 30px #0006`) for lifted and floating elements, and luminous glow only on live dots, selected vectors and the brand mark.
- **Do** mirror RTL layout deliberately: sidebar on the right (`inset: 0 0 0 auto`), flipped borders and margins, swapped icon sides, mirrored inset bars, and keep the SVG canvas `direction: ltr`.
- **Do** keep transitions short (`0.12–0.22s`) and honour `prefers-reduced-motion: reduce` (MechLab transitions off) and coarse-pointer sizing (`16px` inputs, `34px` icon actions).

### Don't:

- **Don't** introduce light grounds, pastel gradients or soft pastel SaaS styling — the confirmed anti-reference — and avoid flat textbook blandness by keeping the instrument readouts and verification states visible.
- **Don't** use signal, status or entity colors as decoration: no rose, orange, lime or mint accents on neutral chrome, and no blue text that is not action, selection, focus or live state.
- **Don't** put glow on static or unverified elements; idle and unknown states stay neutral slate (`#9aacc0` on `#141f2c`).
- **Don't** use hard structural drop shadows, bevels, or `backdrop-filter` on opaque panels — glass is only for floating canvas overlays and the modal scrim.
- **Don't** use radii outside `4–13px` on cards, panels and controls (only status pills and dots `999px`, the orbit core `22px` and the placeholder icon `17px`), and never use 0px square corners.
- **Don't** apply positive `letter-spacing` to Arabic text or rely on tracking to separate Arabic labels; Latin and numeric technical strings keep their `dir="ltr"` isolation.
- **Don't** invent reactions or success styling for unstable, singular or indeterminate systems — neutral or danger styling holds, and verified mint appears only when verification passes.
- **Don't** mix Tailwind utility classes, inline style tokens or a second token layer into the UI; visual rules stay as plain CSS classes in `src/styles.css` with per-entity CSS variables (`--force-color`, `--dl-color`, `--support-color`) fed from `src/features/mechlab/lib/palette.ts`.
