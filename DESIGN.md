---
name: Lucid
description: Zellige Garden — a travel and hotel-operations app painted in zellige green, brass and stone.
colors:
  zellige-green: "#1F4D3F"
  blue-deep: "#173B30"
  blue-night: "#0F2A22"
  blue-mist: "#D3E4DC"
  blue-wash: "#E3EEE8"
  brass: "#C9A24A"
  brass-hover: "#D6B25A"
  brass-soft: "#F4EAD0"
  brass-ink: "#4A3A0E"
  cactus-green: "#2F6B45"
  green-soft: "#E3EFE6"
  alert-red: "#B3261E"
  red-soft: "#FBE9E7"
  amber-soft: "#FFF1D6"
  amber-ink: "#7A4B00"
  ink: "#16211C"
  muted-ink: "#4F5F57"
  line: "#E2E0D6"
  line-strong: "#CFCBBD"
  ground: "#F5F2EA"
  sheet: "#FFFFFF"
typography:
  display:
    fontFamily: "Figtree, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Figtree, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Figtree, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Figtree, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  label:
    fontFamily: "Figtree, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.5
  reference:
    fontFamily: "Figtree, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontWeight: 700
    letterSpacing: "0.02em"
    fontFeature: "tnum"
rounded:
  tag: "6px"
  sm: "9px"
  md: "14px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "14px"
  lg: "22px"
  gutter: "28px"
  gutter-mobile: "16px"
components:
  button-primary:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "11px 20px"
  button-primary-hover:
    backgroundColor: "{colors.brass-hover}"
  button-blue:
    backgroundColor: "{colors.zellige-green}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.pill}"
    padding: "11px 20px"
  button-blue-hover:
    backgroundColor: "{colors.blue-deep}"
  button-quiet:
    backgroundColor: "{colors.blue-wash}"
    textColor: "{colors.blue-deep}"
    rounded: "{rounded.pill}"
    padding: "11px 20px"
  chip:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "6px 13px"
  chip-selected:
    backgroundColor: "{colors.zellige-green}"
    textColor: "{colors.sheet}"
  tag:
    backgroundColor: "{colors.blue-wash}"
    textColor: "{colors.blue-deep}"
    rounded: "{rounded.tag}"
    padding: "3px 9px"
  tag-demo:
    backgroundColor: "transparent"
    textColor: "{colors.muted-ink}"
    rounded: "{rounded.tag}"
    padding: "3px 9px"
  input:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "11px 13px"
  sheet:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.md}"
    padding: "22px"
  rail-link-active:
    backgroundColor: "{colors.zellige-green}"
    textColor: "{colors.sheet}"
    rounded: "10px"
    padding: "10px 12px"
---

# Design System: Lucid

## Overview

**Creative North Star: "Zellige Garden"**

A working travel app painted in zellige green, brass and stone. Zellige green owns the shell as a whole colour field: the top bar, the search band and page-header bands, the staff rail. Brass marks the one active thing. Cactus green confirms. Everything else is a warm stone neutral; there are no greys.

Density is operational, not editorial: one family (Figtree), tabular numerals everywhere, reference codes (LUC-…, TCK-…) shown on every artifact. Photos are the only saturated imagery on browse screens. The guest side is English-first and multilingual; the staff workspace is French and shares the same records and the same status component.

**Key Characteristics:**
- Blue colour-field shell, tinted ground, white sheets: two plies only.
- Solid brass means "this is the active thing / your next action"; soft brass means "the agent said this".
- One family, weight-driven hierarchy, tabular numerals globally.
- Every synthetic value is labeled as demo, sample, simulated or illustrative where it appears.

## Colors

Three inks on a warm stone ground: green for structure, brass for the active thing, green for done.

### Primary
- **Zellige Green** (zellige-green): top bar, search band, page-header bands, selected chips, blue buttons, guest chat bubbles, amenity and fact icons, links. Deep Zellige (blue-deep) is its hover, the pill-switch track and the Ask field; Night Zellige (blue-night) is the staff rail and notice text.
- **Zellige Mist / Wash** (blue-mist, blue-wash): text on blue, inactive tabs, quiet buttons, tags, focus halos on fields, kanban columns, skeletons.

### Secondary
- **Brass** (brass): the active thing only. Search submit, primary CTA (Continue to checkout, Confirm booking, Open My Stay), the signed-in My Stay pill, the current step dot on the stay thread, the "Matches your request" badge, unseen-task ring, new-task count, focus outline. Hover is brass-hover.
- **Agent Brass** (brass-soft on brass-ink): agent voice, not action. "Why it matches" line, "Créée par l'agent IA" tags, announcements, highlighted table rows.

### Tertiary
- **Cactus Green** (cactus-green on green-soft): confirmed and resolved. Thread fill and completed dots, confirmation tick, AI-live chip, OK notices, fair fare range.

### Neutral
- **Ink** (ink): text; also the dark surface of toasts and live captions.
- **Muted Ink** (muted-ink): secondary text, field captions, demo tags.
- **Line / Line Strong** (line, line-strong): dividers; input, chip and thread-track strokes.
- **Ground** (ground): page background, the lower ply.
- **Sheet** (sheet): white cards and panels, the upper ply.
- Status pairs: alert-red on red-soft (errors, urgent, low stock), amber-ink on amber-soft (warnings, AI-offline notices, illustrative estimates).

### Named Rules
**The Brass-For-One-Job Rule.** Solid brass marks the active thing: the current step, the next action, a new item, an agent match. Everything secondary beside it is white, blue or quiet. The Ask button on the band is white with blue-deep text; the AI-offline chip in the top bar is blue-mist text with an amber dot. Agent-authored content uses brass-soft, never solid brass.

**The No-Grey Rule.** Every neutral is tinted from the blue (ground, line, muted ink). Do not introduce neutral greys.

**The Green-Means-Done Rule.** Green appears only for confirmed, resolved or within-range states.

## Typography

**Display Font:** Figtree (with system-ui, -apple-system, Segoe UI)
**Body Font:** Figtree
**Label/Mono Font:** Figtree for labels; ui-monospace (Cascadia Mono, Consolas) only for agent tool-call traces.

**Character:** One humanist sans carrying everything; hierarchy comes from weight (400 to 800) and size, with slightly tight headings (-0.015em) and balanced wrapping.

### Hierarchy
- **Display** (800, 2.25rem, 1.2): page h1; 1.75rem under 760px.
- **Headline** (800, 1.75rem, 1.2): h2 and band titles; 1.45rem under 760px. Price figures (1.75rem/800) and KPI values (2rem/800) share this weight.
- **Title** (700, 1.375rem, 1.2): h3, card names (1.3rem), sub-sections; h4 at 1.125rem.
- **Body** (400, 1rem, 1.5): all running text, tabular numerals on.
- **Label** (600–700, 0.8125rem): field captions, search-bar labels, filter group names, tags (0.78rem/700), thread steps (0.78rem). Sentence case; no uppercase tracking.

### Named Rules
**The Reference Code Rule.** Booking and task references render in the reference style (700, +0.02em, tabular) wherever they appear: My Stay pill, task cards, confirmation (2.1rem/800 when hero-sized).

**The Formatted Value Rule.** Dates read as "Thu 10 Dec" (en-GB, weekday short), including inside date inputs, where a formatted label overlays the native control. Money reads "1,965 MAD" with a no-break space before the currency.

## Layout

Content max width 1320px with a 28px gutter (16px under 760px). Guest pages stack a full-bleed blue band (title or search) over the tinted ground; results use a 250px filter column plus a fluid list; property, checkout, My Stay and Guide navigation use a fluid main column plus a 380–400px sticky side sheet. Rhythm: 6/10/14px inside components, 22px sheet padding, 28–32px between columns.

Breakpoints: 1100px collapses all two-column layouts to one, filters fold into a disclosure, kanban goes to two columns; 760px stacks result cards, the search bar becomes a two-column grid (Destination and Guests full width, Search full width), the Ask line stacks, My Stay tabs wrap, the top bar un-sticks.

**The Staff Rail Layout.** The French staff workspace is a 236px blue-night rail (logo with "équipe", property name, nav links with icons: Tâches, Réservations, Incidents, Avis clients, Annonces, Journal IA; signed-in person and Déconnexion pinned to the bottom) beside a ground-coloured main area (26px/32px padding). The task board is four columns, one per status (Nouvelle, Prise en compte, En cours, Résolue), on blue-wash column trays. The active rail link is filled Zellige green; the unread-task count is a brass pill. Under 760px the rail becomes a fixed bottom tab bar with stacked icon and label, and the board becomes one column.

## Elevation & Depth

Two plies: the tinted ground and the white sheet. Depth is one soft, blue-tinted shadow on sheets; the blue shell bands are flat colour fields with no shadow of their own.

### Shadow Vocabulary
- **Sheet** (`0 1px 2px rgba(22,33,28,.06), 0 8px 24px -12px rgba(22,33,28,.18)`): cards, sheets, KPI tiles, data tables, toasts.
- **Card hover** (`0 2px 4px rgba(22,33,28,.06), 0 18px 32px -16px rgba(22,33,28,.28)`, with 2px lift): result cards only.
- **Search bar on blue** (`0 10px 30px -16px rgba(10,8,60,.6)`): the white search bar sitting on the band.
- **Selected/active rings** (`0 0 0 3px` blue-wash for a selected room or focused field; `0 0 0 2.5px` brass for an unseen task).

### Named Rules
**The Two-Ply Rule.** A surface is either ground or white sheet. Nested containers inside a sheet use ground-coloured insets (ticket updates, action lines, pay box) or a 1–1.5px line, never a second shadowed layer.

## Shapes

Soft and rounded: 14px for sheets, cards, gallery, search bar and kanban columns; 9px for inputs, notices and inner insets; 6px for tags and trace codes; full pills for buttons, chips, tabs, the area switch and status chips. Icons are 1.8px-stroke line drawings on a 24px grid (16/20/28px sizes), drawn in-house, with distinct glyphs per amenity (croissant, snow, terrace, steam, leaf, dumbbell, pool, wifi, utensils, coffee).

## Components

### Buttons
- **Shape:** full pill (999px), 700 weight; sm 7px 14px, lg 14px 26px.
- **Primary:** brass on ink, reserved for the one next action on the view.
- **Blue:** Zellige green on white for repeated per-item actions (View stay, Select, Marquer résolue, Enregistrer).
- **Quiet / Line / Danger:** blue-wash fill; transparent with 1.5px line-strong inset stroke (blue on hover); red-soft fill.
- **On blue:** translucent white (14%, 22% hover); the Ask button is solid white with blue-deep text.
- **States:** 1px press-down, 50% opacity when disabled, busy state swaps the label for a spinner.

### Chips
- **Style:** white, 1.5px line-strong stroke, pill, 600 weight; hover strokes blue.
- **State:** selected fills Zellige green with white text. Used for filters and staff team filters.

### Tags
- Small 6px-radius labels (0.78rem/700) in tonal pairs: blue-wash (type·stars·area, team), green, red, amber, brass-soft (agent provenance).
- **Demo tag:** transparent with a 1px line-strong inset stroke and muted text.

### Cards / Containers
- **Result card:** three-zone grid (300px photo, body, 210px price column with a left rule), sheet shadow, lifts on hover; the agent "Why it matches" line sits in a brass-soft inset and a brass match badge sits on the photo.
- **Sheet:** white, 14px, 22px padding, sheet shadow; the flat variant swaps shadow for a 1px line.
- **Notices:** 9px, icon plus text, tonal pairs (info blue-wash, warn amber, ok green, bad red, agent brass-soft).

### Inputs / Fields
- **Style:** white, 1.5px line-strong stroke, 9px radius, 11px 13px padding, 600-weight caption above.
- **Focus:** blue stroke plus 3px blue-wash halo; invalid stroke is red. Global focus-visible is a 3px brass outline.
- **Search bar:** one white rounded strip of labeled cells (Destination, Check-in, Check-out, Guests) divided by hairlines, cell turns blue-wash on focus, brass Search cell at the end. Date cells show the formatted label over the native picker.

### Navigation
- **Top bar:** Zellige green, 68px, sticky on desktop. Area switch is a blue-deep pill track with the current area as a white pill. Right side: AI status chip, My Stay pill (brass with reference when a stay is signed in, ghost outline otherwise), Staff ghost pill.
- **Tabs:** blue-wash pill track; selected tab is a white pill with a hairline shadow; wraps on narrow screens.
- **Guide tabs:** text tabs on the blue band; the current tab is a ground-coloured tab that joins the page below.

### The Stay Thread (signature)
A request's status as a four-stop garden path: Received → Acknowledged → In progress → Resolved (localized; French on staff: Reçue → Prise en compte → En cours → Résolue). A 3px line-strong track with a green fill that grows (0.6s) to the current stop; passed stops are green dots with a check; the current stop is a brass dot with a pulsing brass halo; a resolved request turns the last label green. One shared component renders it on guest My Stay tickets and in the staff incident editor, with the step marked `aria-current`.

### Labeled Demo and Sample Patterns
Synthetic data is always labeled at the point of use:
- **Demo tag** on result lists ("Demo data"), property pages ("Demo property"), payment ("Simulated"), flight results ("Sample data"), staff demo accounts ("Démo"), manual tasks ("Saisie manuelle").
- **Amber tag** for estimates ("Illustrative estimate"); **warn notice** for simulations ("Simulation. This creates a demo reference only.").
- **Small muted source lines** under content ("Demo catalog: sample properties…", "Source: sample transcript (pre-written, not live audio)", "Paiements simulés (démo)").
- **Dashed pay box** on ground for the demo payment method.
- **Footer line** on every guest page stating that properties, prices, flights and fares are demo data, with a link to Demo access.
- **AI-offline notice** (warn, small) whenever a result came from rules or the phrasebook instead of the live agent.

### Motion
One easing curve (cubic-bezier(.16,1,.3,1)). State changes 0.15–0.2s; thread fill 0.6s; a new ticket flashes a brass ring for 1.2s; toasts rise in 0.35s; the current thread stop pulses on a 2s loop. All of it collapses under prefers-reduced-motion.

## Do's and Don'ts

### Do:
- **Do** paint the shell (top bar, title/search band, staff rail) as a solid blue field and put content on ground and white sheets.
- **Do** give each view one solid-brass active element and keep neighbours white, blue or quiet.
- **Do** use brass-soft for anything the agent authored or matched, and pair it with the agent's reason.
- **Do** render status with the stay thread on both guest and staff sides.
- **Do** show reference codes and money in tabular numerals, dates as "Thu 10 Dec", money as "1,965 MAD".
- **Do** label every synthetic value with a demo tag, illustrative tag, simulation notice or source line where it appears.

### Don't:
- **Don't** introduce neutral greys; tint from the blue.
- **Don't** use solid brass for secondary actions, status chips or decoration.
- **Don't** stack a shadowed card inside a shadowed sheet; inset with ground or a hairline instead.
- **Don't** use green for anything that is not confirmed, resolved or in range.
- **Don't** add a second type family for display.
