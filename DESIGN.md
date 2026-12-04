---
name: Dardan Asllani
description: A senior engineer's career printed as one two-colour thermal till receipt, feeding out of a graphite printer slot.
colors:
  paper: "#eef1ee"
  paper-merchant: "#f2d86a"
  ink: "#1d1b22"
  red: "#c8102e"
  red-merchant: "#a30c24"
  ground: "#1e2124"
  ground-raised: "#2b2f32"
  key: "#3a3f43"
  on-ground: "#c9cec9"
  on-ground-dim: "#9aa19c"
  slot-black: "#0b0c0d"
typography:
  display:
    fontFamily: "Doto, Martian Mono, monospace"
    fontSize: "19.5cqi"
    fontWeight: 900
    lineHeight: 0.86
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Doto, Martian Mono, monospace"
    fontSize: "44px"
    fontWeight: 900
    lineHeight: 1
  title:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontSize: "0.95em"
    fontWeight: 700
    lineHeight: 1.6
    letterSpacing: "0.08em"
    fontVariation: "'wdth' 112.5"
  body:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontSize: "clamp(12.5px, 0.3vw + 11.4px, 15px)"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontSize: "0.85em"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0.04em"
    fontVariation: "'wdth' 87.5"
  terminal:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  none: "0px"
  swatch: "2px"
  slit: "3px"
  nav-key: "4px"
  key: "5px"
spacing:
  frame-sm: "12px"
  frame-md: "20px"
  rule: "20px"
  band-top: "40px"
  receipt-x: "20px"
  receipt-x-wide: "36px"
  tooth: "14px"
components:
  terminal-key:
    backgroundColor: "{colors.key}"
    textColor: "{colors.on-ground}"
    rounded: "{rounded.key}"
    height: "40px"
    padding: "0 14px"
  terminal-key-primary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.key}"
    height: "40px"
    padding: "0 16px"
  nav-key:
    textColor: "{colors.on-ground-dim}"
    rounded: "{rounded.nav-key}"
    padding: "8px 10px"
  nav-key-hover:
    backgroundColor: "{colors.key}"
    textColor: "#ffffff"
  band:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.title}"
    rounded: "{rounded.none}"
    padding: "6px 12px"
  authorized-bar:
    backgroundColor: "{colors.red}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "8px 0"
  paper-button:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
  paper-button-hover:
    backgroundColor: "{colors.red}"
---

# Design System: Dardan Asllani

## Overview

**Creative North Star: "The Till Roll"**

The whole page is one continuous strip of thermal paper feeding out of a graphite printer. Everything on the paper is printed, not rendered: one heat-black ink, one second-colour red, dot-matrix display lines, a monospace body, dot leaders, dashed rules, reverse-printed bands, rubber stamps and a serrated tear. Off the paper is the terminal: a flat graphite ground with a raised slot bar whose controls are physical keys. The two worlds never blend; the paper carries content, the terminal carries controls.

Density is a till's density: narrow column (max 680px), small type at 1.6 line height, information lined up with leaders like prices. Hierarchy comes from the printer's own means, never from colour tints: double-width (`wdth` 112.5) for emphasis, narrow (`wdth` 87.5) for secondary rank, reverse bands for sections, double-height Doto for the few display lines. State is a printed mark (CAPTURED, AUTHORIZED stamps), not a hue change.

There are two paper stocks, selected by `data-copy` on `<html>`: the customer copy (cool thermal white) and the merchant copy (yellow). The red re-inks per stock so stamps keep contrast. In print the receipt drops its paper and becomes a plain white CV.

**Key Characteristics:**
- One continuous paper strip governs layout; the contact stub is a torn piece lying beside it on the counter.
- Two-colour print only: ink plus red. Greys exist only as ordered dot dithers.
- Width axis, not colour, ranks text on paper.
- Whole-line stepped feed on load, one overshoot, then still.
- Terminal controls are soft-shadowed keys that press down; paper elements are flat.

## Colors

A two-ink thermal print on paper, set on a cool graphite terminal.

### Primary
- **Heat Ink** (ink): every glyph, rule, leader, band and solid chart bar on paper. All paper text prints in full ink, including secondary lines. 15:1 on customer paper, 12:1 on merchant paper.

### Secondary
- **Authorization Red** (red, customer stock; red-merchant on yellow stock): the second print colour. Used only for authorization and money moments: the AUTHORIZED bar, the in-progress role stamp, the TOTAL figure, the Capture stub heading, link hover, focus ring and caret. Exposed as `--red`, re-inked to red-merchant under `[data-copy='merchant']` (5.6:1 on yellow; the customer red would fall to 4.2:1).

### Neutral
- **Thermal White** (paper): customer copy stock, the default `--paper`. Also the text colour on reverse bands and the primary slot key.
- **Merchant Yellow** (paper-merchant): alternate stock, swapped in via the paper toggle.
- **Graphite Ground** (ground): page background, the counter the receipt lies on; also `theme-color`.
- **Raised Graphite** (ground-raised): the slot bar.
- **Key Grey** (key): terminal key caps and nav hover.
- **Terminal Text** (on-ground) and **Dim Terminal Text** (on-ground-dim): labels on the terminal only (8.5:1 and 5.1:1 on the slot bar).
- **Slot Black** (slot-black): the printer slit and the perforation dots on small screens.

### Named Rules
**The Two-Ink Rule.** Paper carries ink and red, nothing else. No tints, opacities or flat greys on paper; a grey is an ordered dither of ink dots (`.dither-50` 3px pitch, `.dither-25` 4px pitch).

**The Terminal Greys Rule.** ground-raised, key, on-ground and on-ground-dim belong to the graphite terminal. They never appear on paper.

**The Re-ink Rule.** Red is always `var(--red)`, never a literal, so it follows the paper stock.

## Typography

**Display Font:** Doto (dot-matrix, weight 900), falling back to Martian Mono
**Body Font:** Martian Mono (variable `wdth` axis), falling back to ui-monospace
**Label/Mono Font:** Martian Mono at narrow width

**Character:** Doto is the printer's double-height mode, used for a handful of words. Martian Mono is the printer's face for everything else; its width axis stands in for a thermal printer's double-width and condensed modes.

### Hierarchy
- **Display** (Doto 900, 19.5cqi of the strip, 0.86 line height, -0.02em): the stacked name in the merchant header; fills the strip width. The TOTAL figure uses the same voice at 16cqi in red; 404 uses it at 56px.
- **Headline** (Doto 900, 44px, 1): the Capture heading on the stub, in red.
- **Title** (Martian Mono 700, double-width, uppercase, 0.08em tracking): section bands at 0.95em; role/company names at 1.08em; project, school and stack labels at body size.
- **Body** (Martian Mono 400, clamp(12.5px, 0.3vw + 11.4px, 15px), 1.6): all running text on the receipt. Stub and 404 fix it at 14px.
- **Label** (Martian Mono 400, narrow, uppercase, 0.85em, 0.04em tracking): dates, locations, tags, line numbers, chart company names, copy label. Still full ink.
- **Terminal** (Martian Mono 400, 13px): slot bar links and keys.

### Named Rules
**The Width Axis Rule.** Emphasis is double-width (`.wide`, `wdth` 112.5) plus bold; secondary rank is narrow (`.narrow`, `wdth` 87.5) plus smaller size and uppercase tracking. Never drop a secondary line to grey.

**The Double-Height Rule.** Doto is reserved for single short words or figures: the name, the total, Capture, 404. Never for sentences.

**The Tabular Rule.** Any number that lines up (durations, dates, refs, years) uses `tabular-nums`.

## Layout

A single frame (`max-width: 1440px`) holds a two-column grid from 1024px: the receipt column (`minmax(0, 680px)`) offset left and the counter column holding the stub. Frame inline padding is 12px, 20px from 640px, and `clamp(24px, 8vw, 140px)` left / 24px right from 1024px with a `clamp(36px, 6vw, 110px)` column gap. The slot bar shares the same grid so the slit sits exactly over the receipt.

The receipt is a container (`container-type: inline-size`) so display type scales to the strip, not the viewport. Inside: 20px side padding (36px from 640px), 40px top, 64px bottom above the tear. Rhythm is set by printed furniture: rules carry 20px above and below, bands 40px above and 20px below, line items 36px apart, projects 28px.

Below 1024px the stub follows the receipt after a row of slot-black perforation dots; above, it is sticky (`top: 7rem`), max 340px, rotated -2.5deg. Nav keys hide below 640px; the Print key hides below 1024px; the paper toggle stays at every width (40x40 swatch-only below 1024px).

Information lines up as **leaders**: label, a 1.5px dotted ink rule filling the gap, value right-aligned. Bullet lists use a printed `- ` with hanging indent (`2ch`).

## Elevation & Depth

Two depth models, one per world. Paper is a physical object lying on the counter, so each paper piece casts one soft, low drop shadow and nothing on paper is raised further. The terminal is a machine: the slot bar casts a short shadow over the counter and its keys sit on soft shadows. There are no hard offset shadows and no bevels anywhere.

### Shadow Vocabulary
- **Receipt on counter** (`box-shadow: 0 22px 40px -8px rgb(0 0 0 / 0.55), 0 2px 6px rgb(0 0 0 / 0.35)`): the main strip.
- **Stub on counter** (`box-shadow: 0 18px 30px -6px rgb(0 0 0 / 0.55), 0 2px 5px rgb(0 0 0 / 0.3)`): the torn stub.
- **Slot bar** (`box-shadow: 0 6px 14px rgb(0 0 0 / 0.35)`): sticky header over the counter.
- **Key** (`box-shadow: 0 3px 8px rgb(0 0 0 / 0.35)`): every terminal key.

### Named Rules
**The Flat Print Rule.** Nothing printed on paper has a shadow, gradient or bevel. Depth on paper is only the sheet itself.

**The Key Press Rule.** A key presses by moving down 2px and strengthening its border; its shadow does not change.

## Shapes

Paper is square: zero radius everywhere on paper, with a serrated tear (a conic-gradient mask, 14px teeth) along the receipt's bottom and the stub's top (12px teeth). Stamps are 2px-bordered boxes rotated -2.5deg. Rules are 1.5px: dashed for separators, double for the header close, dotted for leaders, dithered for soft breaks. Terminal parts are lightly rounded: keys 5px, nav keys 4px, the slit's top corners 3px, the paper swatch 2px. The QR code is drawn as square heat dots with `crispEdges`.

## Components

### Buttons
- **Terminal key** (slot bar): 40px tall, 5px radius, key-grey cap, 1px white/10% border, 13px on-ground text, soft key shadow. Hover lifts text to white; active translates 2px down and the border rises to white/30%.
- **Primary key** (Email Dardan): same shape on a paper-coloured cap with bold ink text; active translates 2px and the border turns ink. It is the only paper-coloured control on the terminal.
- **Paper toggle**: a terminal key with a small swatch of the stock in use; `aria-pressed` reflects merchant copy. Choice persists in `localStorage` and an inline head script applies it before paint.
- **Paper button** (on receipt/stub/404): square ink block, paper text, double-width bold uppercase, arrow glyph as inline SVG; hover re-inks the block red.

### Navigation
Terminal-only. Three nav keys (Items, Stack, Total) in dim terminal text, 4px radius, hover fills key-grey with white text. The site name at left returns to the top. Navigation never prints on the paper.

### Band (signature)
Section headings printed in reverse: an ink bar edge to edge with paper-coloured double-width bold uppercase. In print it becomes a black ruled heading with `break-after: avoid`.

### Stamp (signature)
Status mark at the foot of each line item: 2px currentColor border, bold, 0.14em tracking, rotated -2.5deg, 0.8em. Ink reads CAPTURED (finished); red reads AUTHORIZED · IN PROGRESS (current).

### Authorized bar
A full-width red bar with paper text, double-width, 1.4em, 0.18em tracking. In print it becomes a 2px black box.

### Items-by-year chart
Company names (narrow, uppercase) against bars on a 1.5px ink year axis with ticks. Current role is solid ink; finished roles are `.dither-50`. Caption in narrow ink.

### Stub
A torn piece of the same paper: red Doto heading, paper button to email, address with a copy action, external links underlined 1.5px with arrow SVGs, location line and a QR in ink. Contact surfaces carry only email and LinkedIn as contact channels; never a phone number or postal address.

### Paper with a body (signature feature)
The receipt and the stub are sheets with weight (`components/receipt/body.tsx`, elements marked `data-body`). On desktop each leans toward the cursor (receipt up to 1.6°, stub up to 4°) around the middle of what is on screen, so the line being read stays put. On phones it follows the phone's tilt where the browser allows it without a permission prompt. A hard scroll swings the hanging receipt, and an under-damped spring settles it in about half a second. Leaning away from the top-left light dims the receipt with a flat overlay of at most 4.5% black. The end of the roll curls toward the viewer in three hinged creases (16°, 24°, 30°), each a flat facet mixed 3%, 7% and 12% toward ink, the last carrying the tear. Only transform and opacity change. The loop sleeps when still and drops the transform at rest so text stays crisp. Everything is off under `prefers-reduced-motion` and in print, apart from the static curl, which never prints either.

### Motion
- **Feed:** the receipt enters from `translateY(-14lh)` in `steps(16, jump-none)` to `+1lh`, then settles with `cubic-bezier(0.16, 1, 0.3, 1)`; 1.25s.
- **Stub drop:** from `-0.9rem` and -6deg to -2.5deg, 0.5s after a 1.2s delay, desktop only.
- **Paper swap:** background steps in 3 over 0.25s.
- **Lean and swing:** spring with stiffness 0.055 and damping 0.2; a scroll swing peaks around 1.3° on the receipt.
- All of the above are off under `prefers-reduced-motion` and in print.

### Print
`@media print` turns the receipt into a white CV: paper becomes #fff, slot, stub, toggles, QR and copy actions hide (`.no-print`), mask, shadow and offsets drop (`.print-flat`), bands become ruled headings, external links print their URL, and the transaction line becomes a "Contact:" line with email and LinkedIn.

## Do's and Don'ts

### Do:
- **Do** print every paper glyph in full ink or `var(--red)`; rank secondary lines with `.narrow`, smaller size and uppercase tracking.
- **Do** make greys on paper with `.dither-50` / `.dither-25`.
- **Do** spend red only on authorization, the current role, the total, the Capture heading and interaction states (hover, focus ring, caret).
- **Do** line up label/value pairs with dotted leaders and `tabular-nums`.
- **Do** keep controls on the terminal as keys (40px, 5px radius, soft shadow, 2px press).
- **Do** keep every new paper surface square-cornered with a serrated tear where it was torn.
- **Do** check any new red against both stocks; the yellow stock needs red-merchant for 4.5:1.
- **Do** give every new section a print rule: it must read as a plain CV.

### Don't:
- **Don't** put flat greys, tints, opacity or gradients on paper.
- **Don't** use the terminal greys (ground-raised, key, on-ground, on-ground-dim) on paper.
- **Don't** give printed elements shadows, bevels or hard offset shadows; keys get soft shadows only.
- **Don't** set sentences in Doto.
- **Don't** put navigation or controls on the receipt itself.
- **Don't** publish a phone number or postal address anywhere; email and LinkedIn are the only contact channels.
- **Don't** add motion that ignores `prefers-reduced-motion` or runs in print.
