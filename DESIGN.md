---
name: Dardan Asllani
description: A calm finished document; a scanner lens shows the computer-science figure inside each section in baggage-scanner false colour.
colors:
  paper: "#edf1f3"
  ink: "#1a1f23"
  ink-2: "#434c53"
  ink-3: "#59636b"
  rule: "#c9d1d6"
  rule-2: "#dae0e4"
  scanner-blue: "#2c59a6"
  xray-ground: "#f7f9fa"
  xray-light: "#f0a24f"
  xray-mixed: "#6aa350"
  xray-dense: "#3a67b8"
  xray-signal: "#e0801f"
  xray-text: "#8f3f08"
  xray-display: "#d36a12"
  xray-note: "#183c7c"
typography:
  display:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(3.6rem, 12.2vw, 13.2rem)"
    fontWeight: 640
    lineHeight: 0.84
    letterSpacing: "-0.032em"
    fontVariation: '"wdth" 72'
  headline:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(2.4rem, 5vw, 4.6rem)"
    fontWeight: 620
    lineHeight: 0.95
    letterSpacing: "-0.025em"
    fontVariation: '"wdth" 74'
  title:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(2.1rem, 3.9vw, 3.7rem)"
    fontWeight: 620
    lineHeight: 1
    letterSpacing: "-0.022em"
    fontVariation: '"wdth" 80'
  lede:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.15rem, 0.6vw + 0.95rem, 1.45rem)"
    fontWeight: 560
    lineHeight: 1.32
    letterSpacing: "-0.005em"
    fontVariation: '"wdth" 90'
  body:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(16px, 0.28vw + 14.8px, 18px)"
    fontWeight: 400
    lineHeight: 1.55
    fontVariation: '"wdth" 100'
  label:
    fontFamily: "Martian Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.04em"
    fontVariation: '"wdth" 88'
rounded:
  tag: "2px"
  readout: "3px"
  control: "4px"
  lens: "50%"
spacing:
  pad: "clamp(22px, 5.4vw, 84px)"
  gutter: "clamp(16px, 2vw, 28px)"
  belt: "12px"
  belt-narrow: "7px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "15px 22px 15px 20px"
  button-primary-hover:
    backgroundColor: "{colors.scanner-blue}"
    textColor: "#ffffff"
  button-small:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "9px 14px"
  scan-toggle:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "8px 10px 8px 8px"
  scan-toggle-pressed:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  inside-tag:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.tag}"
    padding: "3px 5px 2px"
  inside-tag-xray:
    backgroundColor: "{colors.scanner-blue}"
    textColor: "#ffffff"
  readout:
    backgroundColor: "{colors.xray-ground}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.readout}"
    padding: "6px 9px 6px 8px"
---

# Design System: Dardan Asllani

## Overview

**Creative North Star: "The Scanner"**

The page is a calm, finished document: graphite type on the cool white of a scanner monitor, hairline rules, plain dark buttons, nothing decorative on the surface. The work it describes is invisible by nature, so the world adds one instrument: a scanner lens that shows the same page as an X-ray, with a procedural computer-science figure behind each section that depicts what that section says. The surface is the claim; the lens is the evidence.

The two layers never compete. The surface carries every word and every action and reads completely without JavaScript, WebGL or motion. The X-ray layer is a fixed, masked overlay holding an aria-hidden copy of the page and a WebGL canvas; it adds meaning, never content. Density is editorial and roomy: a 12-column grid, a giant condensed name, generous section padding, one reading column of about 64ch.

Rejected by the direction contract: the dark hero with a floating 3D object over a project-card grid, and the plain text CV.

**Key Characteristics:**
- Cool scanner-white ground, graphite ink, hairline rules; flat surface.
- Archivo across its width axis: condensed for the name and headings, normal for reading.
- Martian Mono only for scanner readouts and INSIDE tags.
- Baggage-scanner false colour (orange light, green mixed, blue dense, near-black where material piles up) lives only inside the lens.
- One figure (or a small set) per section, matched to that section's claim: a data structure, protocol or piece of hardware, never falling code, code glyphs or glowing circuit traces.
- Conveyor roller marks on both page edges travel with the scroll.

## Colors

A near-neutral cool-grey surface with one interaction blue, and a saturated false-colour ramp that exists only under the lens.

### Primary
- **Graphite Ink** (ink): all surface text, the primary button fill, the pressed Full scan toggle, the skip link.

### Secondary
- **Scanner Blue** (scanner-blue): the single interaction colour on the surface. Focus outline (2px, 3px offset), link underline on hover, primary button hover, contact link hover, text caret. Inside the lens it fills the INSIDE tag.

### Tertiary: the X-ray ramp (lens only)
- **Light Orange** (xray-light), **Mixed Green** (xray-mixed), **Dense Blue** (xray-dense): the legend chips for the three material classes. The shader blends each through a light, mid and dark stop as absorbed fraction rises, and ends at near-black (about #090d17) where material overlaps.
- **Scanner White** (xray-ground): the X-ray image's empty ground and the readout panel and paper labels under full-scan copy.
- **Signal Orange** (xray-signal): the readout's blinking recording dot.
- **Burnt Orange** (xray-text): every line of body copy inside the lens (6.9:1 on scanner white), with a knock-out halo in scanner white so glyphs sit on top of the machinery.
- **Scan Orange** (xray-display): the name, section titles, company names and the big contact link inside the lens. Display sizes only (3.4:1).
- **Note Navy** (xray-note): INSIDE note text inside the lens, so the plain-words notes read as a separate voice.

### Neutral
- **Monitor White** (paper): page ground, scrolled header, belt fill, button text on ink.
- **Ink 2** (ink-2): secondary text: job and education meta, the location line, contact line, mono labels at rest (7.7:1).
- **Ink 3** (ink-3): tertiary text: INSIDE notes on the surface, footer, highlight dashes (5.4:1).
- **Rule** (rule): section rules, control borders, the readout border, belt edges.
- **Rule 2** (rule-2): lighter rules between rows inside a section (jobs, stack rows, education rows).

### Named Rules
**The Lens-Only Ramp Rule.** Orange, green and the X-ray blues appear only inside the lens, its readout and its legend. The surface has graphite, greys and scanner blue, nothing else.

**The One Blue Rule.** Scanner blue is the only interaction signal on the surface: focus, hover and caret all use it. No second accent.

## Typography

**Display Font:** Archivo (variable, width axis), with Helvetica Neue, Arial
**Body Font:** Archivo at full width
**Label/Mono Font:** Martian Mono (variable, width axis), with ui-monospace, SF Mono, Menlo

**Character:** One grotesque stretched across its width axis does all the hierarchy: the narrower the cut, the louder the role. The mono is instrument type, reserved for the scanner's own voice.

### Hierarchy
- **Display** (640, wdth 72, clamp 3.6 to 13.2rem, 0.84): the name, set huge in one line across the top on desktop, stacked one word per line at 25.5vw on narrow screens. The big "Email Dardan" contact link (clamp 2.6 to 7.8rem, 0.92) and the 404 numeral use the same recipe.
- **Headline** (620, wdth 74, clamp 2.4 to 4.6rem, 0.95): section titles (Experience, Projects, Stack, Education, Contact).
- **Title** (620, wdth 80, clamp 2.1 to 3.7rem, 1.0): company and project names. Education school names step down (600, wdth 84, clamp 1.5 to 2.2rem).
- **Lede** (560, wdth 90, clamp 1.15 to 1.45rem, 1.32): role, focus and place beside the intro; the place line drops to 440 in ink-2. Stack items use a sibling cut (480, wdth 86, clamp 1.15 to 1.6rem) separated by slashes in rule grey.
- **Body** (400, wdth 100, 16 to 18px fluid, 1.55): reading text, capped at 64ch. Job role 540 wdth 94 at 1.12em; dates use tabular numerals.
- **Label** (Martian Mono 500, wdth 88, 10.5 to 11px, uppercase, 0.04 to 0.06em): the Full scan toggle, the readout, INSIDE tags, the email address under the contact link (0.95rem, not uppercase).

### Named Rules
**The Width Axis Rule.** Hierarchy comes from width before weight: display 72, headline 74, title 80, school 84, stack 86, lede 90, role 94, body 100. Weights stay in a narrow 540 to 640 band for anything above body.

**The Instrument Voice Rule.** Martian Mono is the scanner speaking (readouts, INSIDE tags, the Full scan control, the printed email address). It never sets headings or reading copy.

## Layout

A 12-column grid (gutter clamp 16 to 28px) inside a 1400px max wrap, with page padding clamp 22 to 84px plus half a belt width. The intro runs the name full width, then the lede in columns 1 to 4 and intro copy in 5 to 11. Every content section repeats one pattern: a full-width headline, meta (dates, place, engagement) in columns 1 to 3, content in 4 to 11. Sections are separated by a 1px rule; rows inside a section by a 1px lighter rule. Section heads pad clamp 64 to 120px above; jobs pad clamp 48 to 96px.

Fixed chrome: a header bar (Full scan, LinkedIn, Email Dardan) that is transparent at the top and turns solid paper with a hairline once the page scrolls past 40px, when the name also fades into its left side. Two 12px conveyor belts (7px narrow) run the full height of both page edges; their roller marks move with the scroll.

At 760px and below, or on any coarse-pointer device, everything collapses to one column, meta goes inline above the text, the header keeps an icon Full scan, LinkedIn, Download CV and a small Email Dardan (0.84rem, 0.78rem at 350px and below), and the lens becomes the scanner gantry (see Components).

## Elevation & Depth

The surface is flat. Depth belongs to the instrument: the lens has a glass rim, the readout floats, and the primary button carries a soft drop so it reads as a physical key. Everything else is separated by rules, not shadows.

### Shadow Vocabulary
- **Key drop** (`box-shadow: 0 10px 22px -14px rgb(16 28 40 / 0.7)`): primary button at rest; on hover it shifts to a blue-tinted `0 12px 24px -14px rgb(24 60 124 / 0.75)`. The small header button has none.
- **Header seam** (`box-shadow: 0 1px 0 var(--rule), 0 8px 18px -16px rgb(20 32 44 / 0.4)`): the header once scrolled.
- **Lens glass** (`0 0 0 1px rgb(26 31 35 / 0.26), inset 0 0 0 1px rgb(255 255 255 / 0.65), inset 0 -14px 26px -18px rgb(20 40 70 / 0.35), 0 26px 44px -26px rgb(16 30 48 / 0.55)`): the lens ring.
- **Readout float** (`0 8px 18px -12px rgb(16 30 48 / 0.45)`): the readout panel.

### Named Rules
**The Flat Surface Rule.** Nothing in the document layer casts a shadow except the primary button. Cards, panels and raised sections do not exist.

## Shapes

Square-shouldered and small-radius: 2px on INSIDE tags and the focus ring, 3px on the readout, 4px on buttons, the Full scan toggle and the skip link. The only round form is the lens itself, a perfect circle with four short tick marks at 12, 3, 6 and 9 o'clock. Lines are 1px hairlines throughout; job highlights are marked with a 10px horizontal dash, not a bullet. Icons are authored 16px line SVGs with one stroke weight (1.4 to 1.6, round caps).

## Components

### Buttons
- **Shape:** gently squared (4px).
- **Primary:** graphite fill, paper text, Archivo 600 wdth 96, a 16px mail icon, key drop shadow. Used for Email Dardan in the intro.
- **Hover / Focus:** fill turns scanner blue with white text, 0.2s; pressed nudges down 1px; focus is the global 2px scanner-blue outline.
- **Small:** the header Email Dardan, 9px 14px, 0.94rem, no shadow.
- **Text link:** LinkedIn beside the primary, Archivo 560, underlined, with an out-arrow icon; underline turns scanner blue on hover.

### Full scan toggle
Mono label with a scan-frame icon, 1px rule border, transparent. Hover darkens border and text; pressed (aria-pressed) inverts to graphite. Rendered only once the scanner is running. Icon-only below 760px, the label kept for screen readers. Esc also leaves a full scan.

### INSIDE notes
A plain-words note under each section explaining the mechanism in non-technical terms: 0.9rem in ink-3, max 60ch, led by a small bordered mono tag reading INSIDE. Inside the desktop lens (and line by line in the phone gantry) the note turns navy and the tag fills scanner blue, so the notes are what lights up under the scanner. The tag is the note's inline lead-in and appears nowhere else; it is not an eyebrow over headings.

### The lens (signature, desktop)
A circular mask over the fixed X-ray layer, base radius clamp 112 to 178px (10.5vw), following the pointer on a spring and growing 20% after the pointer rests 650ms. The inside copy is magnified 3.5% about the lens centre, plus a loupe bulge toward the rim and a slightly darker glass edge. Before the pointer arrives the lens rests over the name; the intro laptop sits below it, under the lede and intro copy. Keyboard focus moves the lens onto the focused element. Click-and-hold (200ms, on anything that is not a control) or the Full scan toggle widens it to the whole viewport; in a full scan every line of copy sits on a scanner-white paper label so dense X-ray never runs under text, the job figures slide into the right gutter, and the ring fades out. A text selection on the page is mirrored onto the copy (by character offset, with the CSS Custom Highlight API) and shows inside the lens in scanner blue with white text.

### The portrait (intro, scanner only)
Right of the name, in the free space before the column edge (down to the intro copy on desktop; beside both lines of the stacked name on phones), sits Dardan's head-and-shoulders portrait as a baggage-scanner image: skin reads as light material (orange), hair and beard as mixed (green), the dark shirt as dense (blue). It lives only in the X-ray layer, so it appears under the lens, in the gantry's window and in a full scan, never on the plain page; the readout names it "portrait". It is a flat plane writing density from public/scanner/portrait-density.jpg: two grey halves made once from the photo, on top its darkness with local contrast, below the cut-out mask (the wall flood-filled away). The mask only thins the material, so the soft edges keep their colour. It is hidden when the free space is under 56px wide.

### Company marks (experience and projects, scanner only)
Right of each company name (Woosa, Sogody, Golden Web, Klan Kosova, Tactica, Vision Agency) and of the Mjekrra Store project, about the height of the name's capitals and one third of a line clear of it, sits that company's mark, made the same way as the portrait and shown only under the lens, in the gantry and in a full scan, never on the plain page. Only the symbol is used, never the company's name: the Sogody S, the GoldenWeb target, the Tactica swoosh, the Klan Kosova K, the Woosa mark, the Vision Agency V and the Mjekrra shield. Each is a cut plate: dense all through and denser at its rim, so it reads green with a dark edge, the same false colour as the figures. One map per mark, public/scanner/logo-&lt;id&gt;.jpg (density on top, mask below, as the portrait). The readout calls it "logo". A mark is left out when the name leaves no room for it on its line. Internal apps at Sogody get none.

### The scanner gantry (signature, narrow and touch)
Phones get no lens. The page is the conveyor belt, and a scanner gantry is fixed across the screen, centred at 55% of the screen height and 21% of it tall (150 to 196px). Everything that passes through its window is X-rayed: the figure behind each section shows there and nowhere else. Nothing follows the finger and there is nothing to tap: you scroll and the CV runs through the scanner. The window has hairline edges like the lens ring's, corner brackets out in the margins, a soft shade at each edge, a faint fixed scanner grid that the page slides across, and a slow signal-orange scan line (off with reduced motion). Full scan fades the gantry and its cover out to show the whole screen.
At the ends of the page the gantry rides so every part of the page can pass through it: over the first stretch of scroll it rises from mid-screen to just under the header (so at the very top it sits over the name, where the desktop lens rests), and over the last stretch it drops to the bottom edge. The ride is a CSS scroll-driven animation (scroll timeline) on the gantry and its cover, with no script; browsers without scroll timelines keep the gantry mid-screen. The paper cover is three screens tall, so neither the ride nor iOS Safari's floating toolbar ever uncovers a strip.
It is built inside out compared with desktop, because iOS scrolls on its own thread and tells the page late, so anything placed by script to keep up with the scroll lags. The X-ray (copy and machinery) lies under the real page, pinned to the page, and a fixed paper cover leaves a window open at the gantry, which only moves at the ends of the page. While the page scrolls, no element is placed by script; only the canvas is redrawn, in page coordinates, with a margin either side of the window that grows with the scroll speed, and nothing is drawn while no figure is near the window (the layer's own scanner white shows instead). So inside the window the page's own graphite text sits over the machinery on its paper halos, with no magnification or loupe. A narrow window with a mouse gets the gantry too.
Lines that pass through the window take the desktop X-ray colours, one whole line at a time: burnt orange copy, scan orange name, company and section titles, navy INSIDE notes with the tag filled scanner blue, rust highlight dashes and stack separators. At load (and again when the text re-wraps) the real page's text is split into inline spans, one per visual line; each frame while the page moves, the engine reads where the gantry is and flips an is-xr class on each line (and button) more than half inside it, looked up from the lines' page positions, with a 120ms colour fade (none with reduced motion). Only a class flips while scrolling, nothing moves, so the page still scrolls natively; a line may change a frame or two after it crosses the window edge. A button in the window becomes the desktop lens's button: no fill, a rust hairline, rust label and icon. A full scan lights every line. Selected text on a lit line shows in scanner blue.
Not per pixel as on desktop: a fixed window can't recolour part of a glyph over natively scrolling text on iOS. Blend, filter or mask across the fixed cover don't composite against the layers below on iOS Safari (a filter plus difference-blend version washed the whole page out grey on a real iPhone, though Mac WebKit showed it right).

### Readout
A floating mono panel: blinking signal-orange dot, "Scanning: <section>", the mechanism under the lens, and "Hold to widen". It sits in the right gutter level with the lens and jumps above or below the lens when they would collide. In a full scan it moves to the bottom left, over the empty date column (or the top left under the header when dates are there), and swaps the hint for a light / mixed / dense legend. With the scanner gantry it shrinks to a section-name chip in the header's free left slot, so it never covers copy, and hides when the header has no room.

### X-ray rendering
Figures are closed solids rendered in two passes. Pass one accumulates signed view depth per material class (organic, mixed, metal) into a float target, so each pixel holds how much material a ray crossed. Pass two maps absorbed fraction and effective density to false colour: light material orange, mixed green, dense blue, each darkening with thickness, near-black where solids overlap, with unsharp edge enhancement, per-pixel grain and a faint line-scan streak per row. Only the region under the lens is drawn.

### Figures per section
Each scan section gets a computer-science figure that depicts its own claim, named in the readout: a laptop with its lid open for the intro (fan, heat pipe, CPU, memory, SSD and battery cells); for Woosa an event tree (a webhook event dropping to balance, payout and reserve leaves), a token bucket and a ring buffer; a hash table with a retry that bounces for Sogody; a git branch graph where A and B race and one merges for Golden Web; a load balancer for Klan Kosova; a network switch cabled to services for Tactica; a phone, tablet and laptop with the same layout reflowed for Vision Agency; a state machine (cart, checkout, paid, shipped) for Mjekrra Store; layered architecture with an auth gate for Sogody's internal apps; a server rack for Stack with one unit per group and one drive bay per entry; a Turing machine incrementing a binary number for Education; a TCP handshake for Contact. Colour follows density: chips, nodes, platters and heads read blue (metal), boards and blocks green (mixed), thin links and cases orange (organic); cases are drawn as outlines so the parts inside show. Figures move slowly and speed up with scroll velocity.

### Conveyor belts
12px fixed strips on both page edges (7px narrow), paper fill with repeating graphite roller ticks, ruled on the inner side, moving with the scroll.

### 404
The display numeral, a static readout line ("Scanning: nothing on the belt", dot not blinking), one sentence and a primary button home.

## Do's and Don'ts

### Do:
- **Do** keep the surface page complete on its own: all copy and both contact actions are server-rendered and readable with no JavaScript, no WebGL and no motion.
- **Do** give every new scan section its own figure that depicts what the section says, a readout label, and a plain-words INSIDE note.
- **Do** keep the lens layer aria-hidden and inert, with ids, links and labels stripped from the copy; pointer events always reach the real page.
- **Do** stop drawing 1200ms after the last input; the loop runs only while the lens springs, widens, or the page moves.
- **Do** honour prefers-reduced-motion fully: the lens jumps to the pointer with no spring, the radius and full scan change instantly, figures hold still, grain freezes, the readout dot stops blinking, smooth scrolling and UI transitions are off.
- **Do** load the scanner only after a WebGL2 and float-render-target check; without it the Full scan control, lens, ring and readout never appear and the page stays as it is.
- **Do** print a clean black-on-white CV at 10pt: no header, belts, lens or notes, external links followed by their address, the email address printed in place of the mailto button.
- **Do** keep text AA: ink-3 (5.4:1) is the lightest reading grey on paper; scan orange is for display sizes only.

### Don't:
- **Don't** put orange, green or X-ray blues on the surface layer; scanner blue is the only surface accent.
- **Don't** use Martian Mono for headings or reading copy.
- **Don't** add cards, raised panels or shadows to the document layer.
- **Don't** let dense X-ray run under copy in a full scan; every line sits on its paper label.
- **Don't** publish any contact channel besides email and LinkedIn: no phone number, postal address or GitHub link.
- **Don't** invent metrics, testimonials, logos or numbers; every claim and every figure stands for something true in the work history.
- **Don't** name API objects or versions in copy ("PHP", not "PHP 8.4"; "Stripe", not "PaymentIntents"), and don't list Kubernetes.
- **Don't** run any motion in print, or any motion that ignores prefers-reduced-motion.
