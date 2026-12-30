---
name: "คืนสุสาน (Grave Night)"
description: "A 16-bit cartridge RPG window system drawn in the sprite sheet's own palette, with one teal pixel pointer marking the current choice."
colors:
  out: "#3f2631"
  deep: "#181425"
  navy: "#262b44"
  win: "#3a4466"
  slate: "#5a6988"
  win-hi: "#8b9bb4"
  pale: "#c0cbdc"
  ink: "#f4efe6"
  teal: "#43e1b3"
  teal-hi: "#69ffd4"
  green: "#25956a"
  red: "#e84537"
  red-hi: "#ff706d"
  red-text: "#ff9c99"
  maroon: "#763b36"
  sand: "#eaa56c"
  gold: "#feae34"
  moss-a: "#243020"
  moss-b: "#2a3725"
  clay-hi: "#bd6c4a"
  purple: "#9b4ca3"
  purple-hi: "#d176d0"
  icon-white: "#ffffff"
  icon-blue: "#0099db"
  icon-cyan: "#75e3ff"
  icon-yellow: "#fee761"
typography:
  display:
    fontFamily: "Kanit, system-ui, sans-serif"
    fontSize: "min(clamp(52px, 8.6vw, 96px), 22vh)"
    fontWeight: 800
    lineHeight: 1.3
  headline:
    fontFamily: "Kanit, system-ui, sans-serif"
    fontSize: "clamp(22px, 3vw, 30px)"
    fontWeight: 800
    lineHeight: 1.3
  title:
    fontFamily: "Kanit, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.3
  menu-row:
    fontFamily: "Kanit, system-ui, sans-serif"
    fontSize: "clamp(17px, 1.9vw, 21px)"
    fontWeight: 500
    lineHeight: 1.45
  command:
    fontFamily: "Kanit, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.45
  body:
    fontFamily: "Kanit, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.45
  body-small:
    fontFamily: "Kanit, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Kanit, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
  badge:
    fontFamily: "Kanit, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 800
    lineHeight: 1.45
  hud-timer:
    fontFamily: "Kanit, sans-serif"
    fontSize: "32px"
    fontWeight: 600
  hud-label:
    fontFamily: "Kanit, sans-serif"
    fontSize: "18px"
    fontWeight: 600
rounded:
  none: "0px"
spacing:
  edge-sm: "2px"
  edge: "3px"
  tight: "4px"
  snug: "6px"
  base: "8px"
  row: "12px"
  screen: "16px"
  window-y: "20px"
  window-x: "24px"
components:
  window:
    backgroundColor: "{colors.win}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "20px 24px"
  inset:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "10px 14px"
  icon-cell:
    backgroundColor: "{colors.navy}"
    rounded: "{rounded.none}"
    size: "60px"
  menu-row:
    textColor: "{colors.ink}"
    typography: "{typography.menu-row}"
    padding: "8px 12px 8px 40px"
    height: "44px"
  menu-row-selected:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.ink}"
  menu-row-disabled:
    textColor: "{colors.win-hi}"
  command-strip:
    backgroundColor: "{colors.navy}"
    rounded: "{rounded.none}"
    padding: "5px"
  command:
    textColor: "{colors.ink}"
    typography: "{typography.command}"
    padding: "6px 18px 6px 38px"
    height: "44px"
  command-selected:
    backgroundColor: "{colors.win}"
    textColor: "{colors.ink}"
  command-danger:
    textColor: "{colors.red-text}"
  button:
    backgroundColor: "{colors.win}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "9px 22px"
    height: "44px"
  button-hover:
    backgroundColor: "{colors.slate}"
  button-disabled:
    backgroundColor: "{colors.win}"
    textColor: "{colors.win-hi}"
  button-primary:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.out}"
  button-primary-hover:
    backgroundColor: "{colors.teal-hi}"
  button-danger:
    backgroundColor: "{colors.maroon}"
    textColor: "{colors.ink}"
  button-small:
    padding: "5px 14px"
    height: "36px"
  pause-button:
    backgroundColor: "{colors.win}"
    rounded: "{rounded.none}"
    size: "44px"
  card:
    backgroundColor: "{colors.win}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "14px 16px 16px"
    width: "min(300px, 31vw)"
    height: "236px"
  card-flag:
    backgroundColor: "{colors.sand}"
    textColor: "{colors.out}"
    typography: "{typography.badge}"
    padding: "1px 8px"
  card-key:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    padding: "0 6px"
  hero-tab:
    backgroundColor: "{colors.win}"
    textColor: "{colors.ink}"
    padding: "7px 16px 7px 8px"
    height: "44px"
  hero-tab-selected:
    backgroundColor: "{colors.navy}"
  level-tab:
    backgroundColor: "{colors.win}"
    textColor: "{colors.ink}"
    height: "36px"
  level-tab-selected:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.teal}"
  skill-chip:
    backgroundColor: "{colors.win}"
    textColor: "{colors.ink}"
    padding: "3px 8px 3px 3px"
    height: "48px"
  skill-chip-selected:
    backgroundColor: "{colors.navy}"
  tagline:
    backgroundColor: "{colors.out}"
    textColor: "{colors.ink}"
    padding: "2px 12px"
  toast:
    backgroundColor: "{colors.win}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "5px 16px"
  toast-danger:
    backgroundColor: "{colors.maroon}"
    textColor: "{colors.ink}"
  slider-track:
    backgroundColor: "{colors.navy}"
    width: "170px"
    height: "14px"
  slider-thumb:
    backgroundColor: "{colors.teal}"
    width: "14px"
    height: "24px"
  path-chip:
    backgroundColor: "{colors.navy}"
    rounded: "{rounded.none}"
    size: "22px"
  shop-row:
    textColor: "{colors.ink}"
    padding: "5px 10px 5px 34px"
    height: "52px"
---

# Design System: คืนสุสาน (Grave Night)

This file describes the UI as it ships in code on 2026-12-28. Sources of truth: `src/ui/styles.css` (tokens and every HTML component), `src/ui/UI.ts` (screen templates, focus and keyboard rules), `src/scenes/HudScene.ts` (in-run HUD), `src/data/icons.ts` and `src/core/icons.ts` (pixel icons). Where this file and the code disagree, the code is right and this file is stale.

## Overview

**Creative North Star: "The Graveyard Cartridge"**

The UI is drawn in the same language as the sprites: a 16-bit console RPG window system. Stone-slate windows with a plum outline sit on the game's own checkered graveyard ground, icons are 16×16 pixel art scaled by whole numbers, bars are segmented, and motion moves in steps. The player should see one game, never an app laid over a game. The system was built to refuse one specific thing, the dark rounded app panel with a purple glow, and nothing in it has a rounded corner, a blur, or a soft colour transition.

The surface is an operating surface (menus, a level-up modal that interrupts play every few seconds, pause, results, HUD), so reading speed outranks decoration. Density is moderate: generous 44px rows and large icon cells where the player must choose fast, compact tabular number tables where the player is studying a build. It serves mouse plus keyboard on a 1280×720 desktop canvas and thumbs on a landscape phone around 844×390, weighted equally.

The signature is a single teal pixel pointer. It marks the current choice on menu rows, command strips, cards and hero tabs, and it is real keyboard focus: wherever the pointer is, Enter fires that choice. The mouse moves the same pointer by hovering. There is never more than one on screen.

**Key Characteristics:**
- Palette taken from the Kenney Tiny Dungeon sprite sheet; UI and characters read as one picture.
- Square 3px plum-outlined windows with a light top-left and dark bottom-right inner bevel.
- One teal pixel pointer marks the current choice, and it is real focus.
- 16×16 pixel icons defined in code and scaled by integers (16, 32, 48px); no emoji, no icon font.
- Kanit in four weights for Thai and English; heavy plum-stroked titles when text sits directly on the field.
- All motion uses stepped timing; everything stops under reduced-motion.
- Every screen is usable at 844×390 with 44px touch rows.

### Named Rules
**The Stepped Motion Rule.** Every animation and transition uses `steps()` timing: pointer nudge (0.7s, 1 step, 3px), window open (0.16s, 4 steps), sprite bob (0.9s, 1 step), banish shake (0.4s, 4 steps), toast in/out (0.2s / 0.3s, 3 steps). There are no easing curves anywhere in the UI. `prefers-reduced-motion: reduce` removes all of them, and the HUD's low-HP blink is switched off by the same media query.

## Colors

Nineteen tokens live on `:root` in `src/ui/styles.css`, all cool slate-and-plum neutrals plus four signal hues, every one a colour the sprite sheet already uses. The HUD repeats the same hex values as numeric constants in `src/scenes/HudScene.ts`; the icon set carries its own 20-colour table in `src/data/icons.ts`.

### Primary
- **Ghost Teal** (`teal`, #43e1b3): the pointer, keyboard focus outlines, the focused card's border, values that increase ("+0.6", the new level pip), the selected level tab's text, the XP bar fill, the joystick knob, and the fill of the primary bevelled button. Teal always means "this is selected" or "this goes up".
- **Teal Highlight** (`teal-hi`, #69ffd4): top-left bevel of teal buttons, their hover fill, and the highlight strip on the XP bar.
- **Teal Shadow** (`green`, #25956a): bottom-right bevel of teal buttons only.

### Secondary
- **Potion Red** (`red`, #e84537): HP. The HUD HP bar, the under-player HP bar, the mini-boss bar, a below-baseline stat bar, and the border of a card that can be banished.
- **Red Highlight** (`red-hi`, #ff706d): bar highlight strip, low-HP blink, the timer once the run passes its duration, boss name, and the "defeat" heading (large text only; 3.5:1 on the window).
- **Red Text** (`red-text`, #ff9c99): small red text on a window, such as the destructive command and a negative stat difference. It exists because `red` is too dark for body-size text on a window; `red-text` reaches 4.8:1 on `win`.
- **Dried Blood** (`maroon`, #763b36): fill of the danger button and danger toast, and the empty evolution pip.

### Tertiary
- **Clay** (`sand`, #eaa56c): tags and proper names. The "new" flag, the "starting skill" badge, hero role, passive name, tier reward, the second-language line under the logo, the border of the starting skill's chip.
- **Core Gold** (`gold`, #feae34): evolution and rewards. Evolved-skill card border, filled evolution pip, a ready combine recipe, reward lines, the "victory" heading, hero bonus line, warning toast, equipped title, evolved slot edge and Soul Core counter in the HUD.
- **Clay Shadow** (`clay-hi`, #bd6c4a): a raw hex in the CSS, not a custom property. Top-left bevel of the maroon danger button and danger toast.
- **Boss Purple** (`purple` #9b4ca3, `purple-hi` #d176d0): HUD only. The final boss's HP bar and the slot edge of a combined (tier 2) item.

### Neutral
- **Plum Outline** (`out`, #3f2631): the sprite outline colour. Every border, text stroke, recessed top-left bevel, the tagline strip, dark text on teal and clay fills.
- **Night** (`deep`, #181425): page background and letterbox, the modal scrim (at 90% alpha), bar troughs, the preview canvas ground. Also the browser `theme-color`.
- **Navy** (`navy`, #262b44): anything recessed. Icon cells, inset number tables, command strip, the selected row in a list, selected tabs and chips, slider track, window's dark bevel.
- **Slate Window** (`win`, #3a4466): the window surface, default bevelled buttons, toasts, the hovered or focused command.
- **Slate** (`slate`, #5a6988): hover fill on bevelled buttons, tabs, chips and table rows; the light edge of a recessed cell.
- **Window Highlight** (`win-hi`, #8b9bb4): top-left bevel of a window; disabled text (3.4:1 on `win`, used only for disabled controls); filled baseline stat bar and owned level pips.
- **Pale** (`pale`, #c0cbdc): secondary text. Hints, tags, table headers, stat labels, sub-headings inside windows (5.8:1 on `win`).
- **Bone Ink** (`ink`, #f4efe6): primary text everywhere (8.3:1 on `win`, 12.1:1 on `navy`).
- **Moss** (`moss-a` #243020, `moss-b` #2a3725): the 48px checker of the field behind menu screens. These are the tier-1 graveyard ground colours from `src/data/themes.ts`, so the menu and the first run share one floor.

### Icon-only inks
`icon-white` (#ffffff), `icon-blue` (#0099db), `icon-cyan` (#75e3ff) and `icon-yellow` (#fee761) appear only inside pixel icons. Do not use them for text, fills or borders.

### Named Rules
**The Sheet Palette Rule.** A colour enters the UI only if the sprite sheet already uses it. New UI takes one of the tokens above; it does not introduce a new hex. If a state needs a colour that is missing, pick it from the sheet and add it as a token in `:root`, in the HUD's `C` table, and here.

**The Teal Is Selection Rule.** Teal means "currently selected" or "this value goes up". It is never a decorative accent, a heading colour, or a link colour.

**The Red Text Rule.** `red` and `red-hi` are for bars, borders and large headings. Red text at body size on a window uses `red-text`.

## Typography

**Display Font:** Kanit (with system-ui, sans-serif fallback)
**Body Font:** Kanit (same family)
**Label/Mono Font:** none; numbers use Kanit with `font-variant-numeric: tabular-nums`

**Character:** One family carries both scripts. Kanit's wide, blunt forms at weight 800 with a plum stroke stand in for a pixel title font while keeping Thai vowels and tone marks intact, which a bitmap face would not. Kanit is a brand commitment in PRODUCT.md.

Weights 400, 500, 600 and 800 are loaded (`index.html` requests them from Google Fonts and `src/main.ts` waits for all four before Phaser boots, so canvas text never renders in the fallback). Root size is 16px with line-height 1.45.

### Hierarchy
- **Display** (800, `min(clamp(52px, 8.6vw, 96px), 22vh)`, 1.3): the logo on the main menu only. Bone ink with a 9px plum stroke (`paint-order: stroke fill`) and a hard 6px plum drop; 7px stroke and 4px drop on short screens. English logo uses `min(clamp(40px, 6.4vw, 78px), 18vh)`. The second-language name sits under it at `clamp(13px, 1.5vw, 17px)`, weight 600, clay, tracked 0.4em (0.06em when the page language is English). This lockup is the logo, not a reusable label style.
- **Headline** (800, `clamp(22px, 3vw, 30px)`, 1.3): one per screen. On the field or the scrim it carries a 6px plum stroke; inside a window it has no stroke and is centred. Fixed at 22px on short screens for level-up and settings.
- **Title** (600, 17px, 1.3): section headings inside a window; 18px on cards and the skill preview header. The hero name is a one-off at 24px weight 800.
- **Menu Row** (500, `clamp(17px, 1.9vw, 21px)`): rows in a list window.
- **Command** (600, 17px): entries in a command strip; 18px in the hero confirm bar.
- **Body** (400, 16px, 1.45): default. Card effect lines are 15px at 1.6.
- **Body Small** (400, 14px, 1.55): descriptions in hero detail, capped at 70ch; also compact stat tables and small buttons.
- **Label** (400, 13px): hints, tags, recipes, the level table; weight 600 for the keycap and table headers. Sub-headings inside hero detail are 14px weight 600 in pale.
- **Badge** (800, 12px): "new" flag and "starting skill" badge, plum on clay. Notes and tab subtitles are 12px at 400 to 600.
- **HUD** (600, canvas pixels × `u`): timer 32, level 20, kills 18, HP 18, boss name 18, Soul Core 17, all bone ink with a 5px plum stroke.

### Named Rules
**The Stroke On Field Rule.** Text that sits directly on the field, the scrim or the live game gets a plum stroke (6px headings, 9px logo, 5px HUD). Text inside a window never does.

**The Four Weights Rule.** Only 400, 500, 600 and 800 exist. Set weights explicitly: a bare `<b>` asks for 700, which is not loaded, and resolves to 800.

**The Tabular Numbers Rule.** Any number that changes or lines up in a column (stat tables, level table, tier multipliers, volume, slider value) uses tabular figures.

## Layout

**Stage.** Phaser renders a fixed 1280×720 canvas, scaled to fit and centred (`Scale.FIT`, `CENTER_BOTH`) inside a fixed full-viewport container. The night background shows as letterbox. Above the canvas sit two HTML layers: the touch joystick zone (z 1, only during a run) and the UI overlay (z 2). The overlay ignores pointer events except on buttons, inputs, windows and full-screen shells, so the game stays touchable around it. The HUD is the only UI drawn inside the canvas.

**Screen shells.** Every HTML screen is one full-viewport shell that scrolls vertically if it must, padded 16px (or the safe-area inset where larger). It is either a field screen (the 48px moss checker, used for menu, hero, tier, records, and settings opened from the menu) or a dim screen (night at 90% alpha over the paused game, used for level-up, Soul Core choice, pause, result, and settings opened from pause). Centred shells centre with `margin-block: auto` on the child so content taller than the viewport scrolls from its top instead of being cut off.

**Screen header.** Field screens with a back action use a three-column bar (`1fr auto 1fr`, 12px gap): small back button left, headline centre, optional context chip right (the chosen hero on the tier screen).

**Widths observed.** Menu column 560px max with a 360px list window; standard window 560px, wide window 900px; tier list 820px; hero detail two columns `minmax(280px, 1fr) minmax(320px, 1.25fr)` up to 1120px with a 14px gap; level-up group 980px with three 300px cards at a 14px gap.

**Spacing.** There are no spacing custom properties; values are literal pixels. The recurring ones are 4, 6, 8, 12 and 16px for gaps and padding, 10px and 14px between sibling controls and cards, 20px × 24px window padding, and the two edge units: 3px (window borders and bevels) and 2px (small parts and recessed bevels). The names in the frontmatter `spacing` block are documentation names for these observed values.

**Background scene.** Field screens place the game's own sprites (tombstones, crosses, a bush, three enemies, the heroes) at percentage positions, each at 16px × `k` where `k` is 4, or 6 from 1100×620 up. Characters and enemies bob by exactly one sprite pixel, out of phase; decorations stay still. The main menu shows the scene at every size. Tier, records and settings show it as a side scene only from 1100×560 up, where the window moves to the left (`min(760px, 58vw)` wide, 4vw from the edge) and the scene fills the right.

**Responsive conditions actually in the CSS:**
- `max-height: 520px` (landscape phone): tighter gaps and padding throughout; card icon cell 60 to 40px with a 2× icon; hero portrait 112 to 76px; tier rows 52 to 44px; the command strip of a modal window becomes sticky at the bottom edge so the primary command is reachable without scrolling; settings fits all five rows above it; tier screen fits all seven rows.
- `hover: none` (touch): small buttons and level tabs grow from 36px to 44px; the slider gets a 44px hit area with a 28×44px thumb while the track stays a 14px band; card keycaps are hidden.
- `min-width: 600px`: level-up cards never wrap, always one row.
- `max-width: 760px`: hero detail collapses to one column.
- `max-width: 640px`: tier rows collapse to the number cell plus one stacked column (name, multipliers, reward); the background scene drops to 30% opacity.
- `min-width: 1100px` and `min-height: 560px`: side scene on, windows left-aligned.
- `min-width: 1100px` and `min-height: 620px`: scene sprites at 6× instead of 4×.

### Named Rules
**The 844×390 Rule.** Every screen must work on a landscape phone: the primary command visible without scrolling, every tappable row at least 44px tall. Check new screens at 844×390 and at 1280×720.

**The One Floor Rule.** Out-of-run screens sit on the moss checker; in-run modals sit on the 90% night scrim over the paused game. A window never floats on a flat colour.

## Elevation & Depth

There are no drop shadows, no blur and no glow in the UI chrome. Depth is drawn the way a 16-bit window is drawn: a hard outline plus two hard inner bevel lines made with inset box-shadows that have zero blur. Raised surfaces are lit from the top left; recessed surfaces reverse it. Stacking is otherwise flat: a modal is separated from the game by the night scrim, not by a shadow.

### Shadow Vocabulary
- **Raised window** (`border: 3px solid #3f2631; box-shadow: inset 3px 3px 0 #8b9bb4, inset -3px -3px 0 #262b44`): windows, cards, hero tabs, default buttons, the pause button.
- **Raised small** (`border: 2px solid #3f2631; box-shadow: inset 2px 2px 0 #8b9bb4, inset -2px -2px 0 #262b44`): level tabs; toasts use the 2px bevel inside a 3px border.
- **Recessed** (`box-shadow: inset 2px 2px 0 #3f2631, inset -2px -2px 0 #5a6988` on a navy fill, no border): icon cells, inset number tables, the command strip, the selected level tab.
- **Pressed** (`box-shadow: inset 3px 3px 0 #262b44, inset -3px -3px 0 #8b9bb4; transform: translateY(1px)`): a bevelled button while held.
- **Teal raised** (`inset 3px 3px 0 #69ffd4, inset -3px -3px 0 #25956a`): primary button and a toggle that is on.
- **Danger raised** (`inset 3px 3px 0 #bd6c4a, inset -3px -3px 0 #3f2631`): danger button; 2px version on the danger toast.
- **Sticky bar edge** (`box-shadow: inset 0 3px 0 #8b9bb4` under a 3px plum top border): the sticky hero confirm bar.
- **Logo drop** (`text-shadow: 0 6px 0 #3f2631`): the logo only.

### Named Rules
**The Bevel Not Shadow Rule.** Every shadow in the system is an inset box-shadow with zero blur and zero spread, 2px or 3px, using two palette colours. Nothing casts a shadow onto what is behind it. The one outward shadow is the logo's hard text drop, and it stays on the logo.

**The Sunk Selection Rule.** A selected or current item is shown by sinking it: navy fill, with a teal border (hero tab, skill chip), teal text (level tab), or the pointer (list row). Selection never raises or enlarges an element.

## Shapes

Everything is a rectangle with square corners; the only `border-radius` in the stylesheet is an explicit `0` that removes Firefox's default slider-thumb rounding. Borders are solid plum: 3px on windows, cards, buttons, toasts and the preview canvas; 2px on small parts (level tabs, skill chips, keycap, pips, stat-bar troughs, slider, table rules).

Bars are segmented, never smooth. Stat bars are 10px blocks with 2px gaps inside a 14px trough; level pips are 11px squares (9px on short screens) with a separated square for the evolution slot; HUD bars are divided by 2px plum ticks. Segments, the field checker, the pause glyph and the touch slider track are produced with hard-stop gradients, which are pattern generators here, not colour blends.

The only non-rectangular silhouette is the touch joystick: a stepped pixel octagon cut with `clip-path` (112px base in navy with a 3px plum rim, 48px teal knob), the same material as a window.

Pixel art is always rendered with `image-rendering: pixelated`. The pointer is a 7×7 pixel right-pointing triangle stored as an inline SVG data URL (`--ptr`) and normally shown at 14px (2×).

### Named Rules
**The Square Corner Rule.** No rounded corners, pills or circles. If a shape must not be a rectangle, step it in pixels with `clip-path`.

**The Integer Pixel Rule.** 16×16 art is shown at 16, 32, 48, 64 or 96px, never at a fractional multiple, and the cell around it is the icon plus a fixed margin (32 in 38, 32 in 40, 32 in 52, 48 in 60, 96 in 112).

## Components

Components are plain CSS classes composed in `innerHTML` templates in `src/ui/UI.ts`. Class names are given so new screens can reuse them. Every interactive element is a `<button>` with `data-act` (and optional `data-arg`); one delegated click handler on the overlay dispatches on it.

### The Pointer (signature)
A 14px teal pixel triangle at the left of a row (12px in, vertically centred), or above a card or hero tab rotated to point down (22px above the top edge). It is invisible at rest and appears on hover or focus with a 3px stepped nudge every 0.7s. Add it by giving a button the pointer class (`pick`, plus `above` for cards and tabs).

The pointer is focus, and `UI.ts` enforces that:
- **Default.** After every render, focus goes to the element marked `data-default`, or to the first enabled card. Each screen has exactly one `data-default`, and it also carries the `primary` class so the pointer still rests on it if focus leaves the screen.
- **Mouse.** Hovering a list row, command, card or hero tab with a mouse moves focus to it. Touch does not.
- **Arrows.** Up/Down move within a list window; Left/Right move within cards, a command strip or hero tabs. Movement wraps and ignores key repeat. On the hero screen Up goes to the selected hero tab and Down to the confirm command.
- **Enter.** Fires the focused choice. Key repeat is swallowed so a held Enter cannot run through several screens. If focus was lost, Enter fires the default; on a card screen it only returns the pointer to the first card.
- **Re-render.** When the same screen re-renders, focus returns to the same `data-act` + `data-arg`. After reroll or banish it returns to a card.
- **Guard.** Card picks and arrow moves are ignored for 350ms after a level-up or Soul Core modal appears, so a held movement key or a dragging thumb cannot choose by accident.
- **Shortcuts.** Esc or P pauses, resumes, or leaves settings; Esc clicks the back button where one exists; 1, 2, 3 pick level-up cards; R rerolls.

Buttons outside this system keep the browser focus ring: a 3px teal outline with 2px offset on `:focus-visible`. List rows and commands suppress the outline because the pointer and the navy or slate fill already show focus.

The same triangle is reused as a mask or background for the inline "becomes" arrow that replaces "→" in text (9px, current text colour), the back button's arrow (12px, mirrored), and the loading indicator (14px, nudging).

### Windows
- **Shape:** square, 3px plum border, raised bevel.
- **Background:** slate window; text bone ink.
- **Internal Padding:** 20px × 24px for a standalone window (`panel`), 14px × 18px on short screens; 18px × 20px for hero detail columns; 9px for a list window.
- **Variants:** standard 560px, wide 900px, modal (column with 12px gap, headline, content, command strip last).
- **Entrance:** a modal window or card opens with a 0.16s four-step vertical unfold from its centre line (`pop`), played only when the screen changes, never on a re-render of the same screen.

### List window (vertical menu)
A window whose rows are the choices: main menu, tier select and run modifiers. On short screens (≤520px tall) the four-row main menu becomes two columns so the whole screen still fits without scrolling.
- **Row:** transparent, left-aligned, 44px minimum, 40px left padding to leave room for the pointer.
- **Hover / Focus:** navy fill plus pointer; no outline.
- **Disabled:** window-highlight text, no fill, no pointer. Information the player needs on a locked row (the unlock condition) stays at pale so it remains readable.
- **Tier row:** four columns (40px number cell, theme name, HP/DMG multipliers plus the stage boss in pale, reward in clay; `40px 1fr 1.3fr 1.1fr`), 52px tall; cleared tiers show a 16px check icon.
- **Check row (run modifiers):** the same four-column row used as a switch (`role="switch"`, `aria-checked`): the number cell becomes a recessed box that holds the check icon when on, then name, effect in pale, bonus in clay. A row with no bonus (`.span`) lets the effect text run to the end. A solid deep strip under the list carries the one-line explanation; it is hidden on short screens, where the seven rows fill the screen.

### Command strip (horizontal choices)
The closing row of a modal window and the hero confirm bar: pause (resume / settings / quit), result (next tier / retry / menu), settings (back), hero (select).
- **Style:** a recessed navy strip, 5px padding, commands centred and wrapping.
- **Command:** transparent, 44px minimum, 38px left padding for the pointer, weight 600.
- **Hover / Focus:** slate-window fill plus pointer.
- **Destructive:** red-text label, same shape (quit run).
- **Short screens:** in a modal window the strip is sticky at the bottom edge and takes the window colour.
- **As tabs (`.cmd.tabs`):** the same strip at the top of a window switches its content (records: stats / quests / bestiary / recipes). The current tab is marked `.on`: teal text on the window colour, with `aria-pressed`; the pointer still shows focus only.

### Cards (level-up and Soul Core)
Up to four choice cards in a row; the most time-critical component.
- **Shape:** a raised window that is a button, up to 300px wide, 236px minimum height, padding 14px 16px 16px. Level-up cards (`.lv`) share the row width equally; other card modals keep `min(300px, 31vw)` with a 196px minimum.
- **Content order (Soul Core and mid-run cards):** 60px recessed icon cell with a 48px icon, title (18px/600), pale tag line (kind and damage type, or the level change written with the pixel arrow), effect lines (15px) with the changed value in bold teal, level pips pinned to the bottom edge.
- **Content order (level-up, `.lv`):** a header row (54px icon cell, then title over tag line), what the pick is in one or two plain lines, the "after picking" block, and a bottom row that holds the level pips (skills) or the build path chips (items) beside the keycap.
- **After block (`.after.inset`):** a recessed navy panel answering "what changes if I take this". A clay 12px/800 label, then one row per changed value: name in pale on the left, `before → after` on the right in tabular numerals, the after value bold teal (bold `red-text` if worse), and for the build's estimated damage per second a 12px percent change. Things that happen at once (items combining, a skill awakening) follow as gold `.recipe.ready` lines. Every number is computed from the live run, so a card whose item combines on pickup shows the combined result.
- **Narrow and short screens:** under 800px wide the four cards wrap to two rows. Under 520px tall the heading moves to the top left with the reroll and banish buttons at the top right, so the cards get the rest of the height; the percent change is dropped so each row stays on one line.
- **Live preview (`.lv-sim`, level-up only):** one simulation canvas shared by all four cards, showing the card the pointer is on. On screens at least 900px wide and 600px tall it sits in a row above the cards: heading right-aligned on the left, the canvas in the centre (2:1, as tall as the screen can spare, 150 to 250px, 3px outline), and on the right a caption straight on the dimmed game: a clay outlined label, the simulated skill's icon cell, name and level, one line saying what is shown, one pale line saying how to change it. On smaller screens there is no room above the cards, so the canvas becomes a floating window (navy fill, 3px outline, a 2px teal ring) docked at the bottom corner opposite the card being viewed; it covers the lower half of the cards on that side, ignores pointer events so the cards underneath stay reachable, and appears only after the player points at or taps a card.
- **Tap to preview (touch):** with no hover, the first tap on a card moves the pointer and the preview to it and swaps its bottom row for a teal strip reading "tap again to pick"; the second tap on the same card picks it. The line under the heading says so. Number keys and banish mode still act on one press.
- **Flag:** "new" in badge type, plum on clay, hanging from the top border at the right.
- **Keycap:** the number shortcut in a small navy box at bottom right; hidden on touch devices.
- **Hover / Focus:** border turns teal and the pointer appears above the card. No lift, no scale.
- **Evolved (Soul Core):** gold border. The last line is a `.recipe.ready` hint that an awakening branch choice follows.
- **Banish mode:** eligible cards get a red border and a single 0.4s shake; ineligible cards are disabled at 50% opacity.
- **Pips:** owned levels in window-highlight, the level this card grants in teal, empty in navy; the evolution slot is separated by 4px, maroon when empty and gold when filled.

### Mid-run choice cards (mutation, route, pact, bounty, stamp, chain)
The same card as level-up, reused by six modal screens (`UI.cardsModal`). Each has a heading with a 32px icon, one pale line that says what is being decided, and two or three cards; number keys pick a card on all of them.
- **Mutation (`.c-mut`):** teal border, three cards. Opens at skill level 3, level 5 and on awakening; the awakening tier uses the evolved name and stats and says so in the sub-line and tag. Lines are the skill's stats as before → after with the pixel arrow; a better value is bold teal, a worse value is bold `red-text` (`.loss`). It is the only place a card states a loss in a stat line.
- **Route:** three cards. A 48px sprite from the destination theme in the icon cell, the theme name, a modifier line with zero to two skull icons (`.tag.risk`, `red-text`, when dangerous), the stage goal (`.goal`, teal, icon and bold name first), the theme's mechanic (`.mech`), the mid-stage change, the boss with its trait when it has one (`.trait`, bold `red-text`, description in parentheses) and its weakness and resistance (`.wk`, 13px, element icons inline), and the reward in gold on the last line. What a finished goal pays is the same on all three cards, so it sits once in the line under the heading. On screens up to 520px tall the icon moves beside the name, `.mech` and the trait description are hidden, the heading shrinks to 20px, and only the last line keeps clear of the number badge, so the row fits 844×390 without scrolling. Cannot be dismissed.
- **Pact (`.c-pact`):** red border. Two labelled blocks: "gain" (12px weight 800 teal label) and "in exchange" (same label in `red-text`), each over one plain sentence. A small bevelled "decline" button sits under the row and carries `data-esc`, so Esc declines.
- **Bounty reward:** three plain cards (icon, name, one line).
- **Stamp:** three cards (icon, name, one line, then a pale line listing the owned skills it fits). The Stamp of the Hand adds a line with its key or button. Choosing one opens the stamp window.
- **Chain:** three cards with the skill's own icon and a heading "trigger → skill" joined by the pixel arrow.
- **Dismissal:** a modal can be closed with Esc only if it contains a `[data-esc]` control; route, mutation and bounty have none because a choice is owed. The same goes for the stamp and chain picks.

### Build path chips
One line that shows where an item leads (`UI.pathHtml`, `.path`): `this + partner ▸ result + partner ▸ relic`, then the final item's name in clay.
- **Chip (`.pc`):** a 22px navy square with a 2px plum border and a 16px icon at 70% opacity.
- **States:** the item on offer has a teal border; an item already held has a gold border; an ingredient held only inside a combined item has a dashed clay border; the rest stay plum and faded. Icons in the first two states are fully opaque.
- **Where:** item cards (level-up), shop rows, the pause item list, and the recipes tab. On short screens the line drops to 12px.

### Merchant window
A wide modal with a two-column grid (`.shop-grid`, 1.25fr / 1fr; one column under 700px wide): stock on the left, the player's items on the right, and the purse (gold tabular number with a coin icon) in the header.
- **Row (`.shop-row`):** a list-window row with a `40px 1fr auto` grid: 40px recessed icon cell, name (600) over a 13px pale effect line and the build path, then the price in gold tabular type. 52px minimum (44px on short screens).
- **Price states:** gold when affordable, `red-text` when not, teal with a plus sign for a sell value. A sold row keeps its place at 45% opacity with "sold" in pale; a full-inventory row says so in place of the price. Unbuyable rows are `disabled` and skipped by the arrow keys.
- **Selling:** the first press arms the row (maroon fill, the note turns to "press again to sell"); the second press sells. Any other action in the window (another row, a purchase, restock, leave) disarms it.
- **Commands:** a sticky command strip with "restock · cost" (disabled text when unaffordable) and "leave" (`data-esc`, default).
- **Keys:** up and down move within a column, left and right change column, down from the last row reaches the strip. Focus stays in the list after a purchase.
- **Toasts are hidden** while the merchant is open; every result is already visible in the rows.

### Stamp window
The merchant's two-column window reused (`.stamp-grid`, 1fr / 1.25fr): stamps on the left (selected row's text in teal, "on <skill>" or "not in use" below the name), skills on the right.
- **Skill row:** name, then two 16px slots: the stamp's icon, or a dashed pale square at 50% opacity when empty. The estimated damage per second before → after sits where the price goes. A skill that cannot take the stamp is disabled and says why in place of the effect line; a stamp that would be pushed out is named.
- **Note:** the selected stamp's full text sits above the columns with a reserved two-line height, so the lists do not jump. On screens up to 520px tall the sub-line is hidden and the reserve dropped.
- **Command:** a sticky "done" (`data-esc`, default). The same window opens from the pause screen.

### Loadout list
The tier-list window reused with seven labelled groups (`.loadout`, `.list-h` 14px clay headings): passive, ability, dash, starting-skill casting, charm, outfit, weapon. An ability row's description has a second line for what it does right after a dash. Each row is `34px 1.05fr 1.7fr 1fr`: a 34px recessed cell holding a teal check when equipped, icon and name (17px/600), a pale description, and a clay stat or the lock line ("mastery Lv N" with a lock icon). Locked rows are disabled. One vertical arrow-key order runs through all seven groups. A row unlocked by a feat shows the feat's condition in place of the mastery level.

### Skill and item sub-lines
- **Mutation list (`.muts`):** a two-column definition list, tier in clay (Lv 3, Lv 5, then the evolve icon with "awakened") then one line per option, three per tier (name in ink 600, effect in pale), 13px. Used on the hero screen for the viewed skill.
- **Sub-line (`.sub-li`):** a 13px pale line indented 24px under a pause-screen entry: chosen mutations under a skill (teal plus icon), build path under an item, the trade under a pact.
- **Weakness line (`.wk`):** "weak to / resists" with 16px element icons; on the bestiary cell, the boss bar (canvas) and route cards.
- **Affix legend (`.affixes`):** under the bestiary grid; a 14px colour swatch with a 2px plum border (the same tint the elite sprite gets), the affix name (600) and a 13px pale line.
- **Recipe row:** a quest-list row with the result's icon, name, tier and effects on the left and the two ingredients (`.rp`, icon + name) on the right; relic rows get a gold inner edge on the icon cell.

### Action buttons (in-run)
Two raised squares at the bottom right of a run: hero ability, then dash (`#acts` in `UI.ts`).
- **Shape:** 56px (68px on touch), 3px plum border, raised bevel, a 32px icon; 10px apart, 16px from the edges or the safe-area inset.
- **Cooldown:** a night veil at 80% opacity covers the icon from the top and shrinks to nothing (`--cd` from 1 to 0, updated every 80ms).
- **Ready:** the border turns teal. Pressing reverses the bevel.
- **Keycap:** the first key bound to the action (E and Space by default, or a mouse button's short name) in a small plum box hanging off the bottom-right corner; not rendered on touch devices.
- **Charges:** a dash that stores more than one use shows the number left in a small teal box (12px weight 800, plum text) at the top-left corner; the veil only runs while a charge is refilling.
- **Gold face:** gold fill, ink border and no veil while pressing now gives the timed version: a gold cast, a rhythm-dash link, or an ability pressed right after a dash.
- **Focus:** they are `tabindex="-1"` and act on `pointerdown`, so keyboard focus never leaves the game; the keys are the keyboard equivalent.

### Quest list and bestiary
- **Quest row:** `40px 1fr auto` grid with a 2px navy rule between rows: a 40px recessed cell (check icon when done, the reward's icon at 55% opacity when not), name (600) over the condition (13px pale), and on the right the progress in tabular bold (teal when done) over the reward (13px clay). Below 640px wide the right block drops under the text.
- **Bestiary cell:** an auto-fill grid (250px minimum) of recessed navy cells: a 56px moss cell with the 48px sprite, then name (600), kill count (13px clay, tabular) and a one-line tip (13px pale). An enemy never killed shows its sprite as a black silhouette at 60% opacity, "???" and "not met yet".

### Element and pairing notes
Small text lines that explain build links; they add no new surface.
- **On a card:** a 13px line under the effect lines with a 16px element icon: the element and its status, or how many sources of that element the build has. It turns teal and weight 600 when taking the card would reach resonance. Pairing lines (recipe partner, awakening item) use the same 13px pale note style.
- **On pause:** each owned skill shows its element icon after the level, and a row under the list gives sources / needed per element (teal once resonant). Element icons that stand alone carry the element name as `alt` and `title`.

### Recessed cell and inset table
- **Icon cell:** a navy recessed square that frames every large icon and the hero portrait (38, 40, 52, 60, 112px).
- **Inset table:** a recessed navy block (10px × 14px padding) holding a two-column definition list: pale label left, weight-600 tabular value right, 6px × 20px gaps (1px rows in the compact variant, four columns in the hero stats variant). Used for run stats, records and hero base stats.

### Stat bar
A label, a segmented trough and a value in a `92px 1fr 92px` grid. Fill is window-highlight at baseline, teal above baseline, red below, with the signed difference beside the number in the same colour.

### Level table and tabs
- **Level table:** 13px tabular, centred, pale header over a 2px plum rule, 2px navy rules between rows; the viewed row is navy with a teal weight-800 level number; rows highlight slate on hover.
- **Level tabs:** six equal 36px raised-small tabs (44px on touch) under the preview; the current one is recessed with teal text; the sixth shows the evolution icon.
- **Skill chips:** an auto-fill grid (160px minimum) of 48px chips with a 38px icon cell; clay border marks the hero's starting skill, teal border plus navy fill marks the one being previewed.
- **Preview canvas:** 5:3, 3px plum border, pixelated; it runs the live skill simulation.

### Hero tabs
Raised tabs, at least 44px tall, with a 48px sprite, name (600) and role (12px pale). Hover is slate; the viewed hero sinks to navy with a teal border and no bevel; a locked hero's sprite is greyscale at 60% brightness with a 16px lock icon by the name. They take the pointer from above. On short screens (max-height 520px) the role line is hidden and the sprite is 32px, so all five heroes fit one row.

### Buttons
The bevelled button is the system's second selection idiom and is narrower in scope than the pointer (see Known limits).
- **Shape:** square, 3px plum border, raised bevel, weight 600. The base size in CSS is 9px × 22px padding and 44px tall, but no template uses it: every bevelled button that ships is the small size.
- **Hover / Active:** slate fill on hover; bevel reverses and the button drops 1px while pressed.
- **Disabled:** window-highlight text, bevel removed.
- **Toggle on:** teal fill, plum text, teal bevel, with `aria-pressed`. The same look is defined for a standalone primary button (teal-highlight fill on hover), which no template uses.
- **Danger:** maroon fill, clay-shadow bevel. Shipped once: the banish button while banish mode is armed (label becomes "cancel").
- **Small:** 5px × 14px padding, 14px text, 36px tall (44px on touch). Used for back, toggles, equip, reroll, banish.
- **Back:** a small button whose label is preceded by the pointer mirrored to point left.
- **With icon:** a 16px icon 6px before the label.
- **Pause button:** a 44px raised square at top right during a run (54px from the top, 12px from the right) whose two-bar glyph is drawn with a hard-stop gradient, not a character.

### Inputs / Fields
The only input is the volume slider.
- **Style:** 170px × 14px navy track with a 2px plum border; 14×24px teal thumb with a 2px plum border; live percentage beside it in tabular bold.
- **Focus:** 3px teal outline, 3px offset.
- **Touch:** 44px tall hit area with the 14px track drawn through its middle, 28×44px thumb.
- **Setting row:** label left, control right, 8px vertical padding, 2px navy rule below.
- **Controls window (`.controls`):** opened from settings, hidden on touch devices. Setting rows with a set of small toggles for how to move and how to aim (`role="radiogroup"`), a pale line explaining the chosen move mode, then one row per action with two equal key slots (`.btn.key`, at least 104px wide, a dash when empty). A slot waiting for a key turns gold and shows "…". The line above the slots gives the instruction or says why a key was refused.

### Toasts
Transient run messages, stacked top centre (110px from the top, at most four, about 2.4s each). A small raised window: 5px × 16px padding, 15px weight 600, single line. Variants change one thing: gold text (mini-boss warning), teal text (item gained, skill awakened), maroon fill (boss or warden arriving). They step in from 8px below and step out upward. Pending toasts are cleared when the result window opens so nothing covers its headline. While a mid-run card modal or the pause window is open they move to the bottom edge (14px up) so they never cover the heading; on short screens, where the cards reach the bottom, they sit at the very top instead in a smaller size (13px, 1px × 12px padding). They are hidden in the merchant window.

**Boss grade** (`.toast-grade`, and the `.grades` list in the result window): a 30px square badge with a 3px plum border beside the boss name and a 13px pale tabular line (time, hits, close calls, staggers). S is plum on gold, A teal on navy, B pale on navy, C the same at 75% opacity. The toast stays 5s.

### Tags and chips
- **Flag / badge:** plum on clay, 12px weight 800, 1px × 8px padding, no bevel.
- **Tagline strip:** bone ink on a solid plum strip under the logo.
- **Context chip:** a small raised window with a 32px sprite and a name, used in the tier screen header. The text-only variant (`.pad`, clay text) shows the total modifier bonus.

### Icons
All icons are 16×16 pixel art in `src/data/icons.ts`: either a 16-row character grid coloured through the 20-entry palette table, a palette swap of an existing grid, or a frame taken straight from the Kenney sheet. `src/core/icons.ts` rasterises each once at boot into a Phaser texture (for the HUD) and a data URL (for HTML). In HTML an icon is an `<img>` with empty alt text at 32px by default, 16px inline (`s`), 48px in a card. To add one, add an entry keyed by the skill or item id; unknown ids fall back to a placeholder.

### In-run HUD (canvas)
Drawn by `src/scenes/HudScene.ts` in canvas pixels, multiplied by a scale `u` that compensates for the canvas being shrunk: `u = clamp(round(0.95 / shownScale × 4) / 4, 1, 1.75)`, recomputed on resize. At `u = 1`:
- **XP bar:** full width at the top, 14px tall including 3px plum edges, teal fill with a teal-highlight top strip, a plum tick every 32px.
- **Timer:** 32px, top centre; turns red-highlight while a stage boss or the final boss is up. It is flanked by two 17px lines: the stage ("stage 1/3", clay) on the left and the countdown to the stage boss (pale) on the right. When the scaled slot row would reach the left line (phones), both stack in two lines to the right of the timer. A coin count with a coin icon (gold, 18px) sits under the kill count. Level at top right (20px); kill count with a skull icon below it (18px), shifted left when the HTML pause button overlaps the canvas.
- **Slots:** two rows at top left, skills then items, 38px squares (3px edge + 32px icon at 2×) with 4px gaps. Filled slots are navy with a night top-left shade; empty slots are fainter. Edge is plum by default, gold for an evolved skill, purple-highlight for a combined item and gold for a relic. The row lengths follow the charm in use (6 and 6, or 7 skills and 3 items). Skill slots not yet opened show a lock icon at 50% opacity. Five 4px-tall pips under each skill: pale for owned levels, teal at level 3 and 5 once that mutation is chosen, all gold when evolved. Items whose bonus depends on play (Steady Breath, First Edge, Taproot) get the same 4px gauge under their slot, pale while it builds and teal-highlight once the bonus is on, and the slot edge turns teal-highlight for as long as it lasts.
- **HP bar:** bottom left, 240×18px, red with red-highlight strip, tick every 24px, value text beside it. At 35% HP or below it blinks red-highlight every 160ms unless reduced motion is requested. A blood shield (Hip Flask) is a gold strip over the top third of the bar and a "+n" after the value.
- **Boss bar:** top centre under the name, up to 520px wide but never overlapping the slots, 10px tall; purple for the final boss, red for mini-bosses. A 15px pale line under it names the boss's weakness and resistance. The name line also carries the boss's trait, and while the boss is shielded between phases it turns yellow and adds what is left to break (barrier % or guards remaining).
- **Stagger gauge:** a 5px bar directly under the boss HP bar, same width and frame. Teal while it builds (only the player's good plays fill it), flashing pale when it gains; gold and draining while the boss is down. The name line then reads "Staggered!" in yellow and drops the trait so it stays clear of the slots on phones.
- **Radar** (HTML `#radar` button with a canvas, drawn by `src/ui/MapView.ts`): under the coin count, right-aligned with it, 3px plum edge. Drawn at 1 cell = 2 CSS px with `image-rendering: pixelated`, so circles are stepped, never antialiased. 75 or 55 cells square (57 or 43 on short screens, never above a third of the field's height). Navy floor at 82% opacity, night when the stage is dark. Every symbol has its own silhouette with a plum outline as well as its own colour: goals and vault keys gold, events and merchant teal, bosses purple, the Warden a red cross that blinks to ink every 240ms (steady under reduced motion). Crowd ticks on the edge are red, 1–3 cells thick. It redraws every 80ms. A `M` key tag sits at its lower left on devices with a pointer.
- **Map screen:** a dimmed overlay with one window: the map well (night = unexplored, window blue = explored) and a legend column with the same symbols. Named points carry a 13px label on plum that shifts down when labels collide. The primary button, a tap anywhere, `M` or `Esc` closes it.
- **Boss arena** (`src/systems/BossFight.ts`, on the field): a 3px red ring on a 10px plum band with bone stakes, radius 440. It closes in from 760 over 1.4s and disappears when the boss dies or the Warden arrives.
- **Event line:** 17px gold text under the timer (under the boss bar when one is shown) naming the running event and its progress or seconds left; empty when no event is active. The active bounty or stage goal is a second 17px line in teal-highlight below it (name, progress, seconds left). A third line names the running stage rule or mid-stage change and its seconds left.
- **Shrine boon:** 16px gold text just above the HP bar with the boon's name and seconds left; a cursed coffin's omen uses the same line.
- **Draw order on the field** (`DEPTH` in `src/config.ts`): the player's rings, glows, slashes and lightning sit under the enemies at 50–55% alpha; the player's shots sit just above the enemies with a 30% glow; danger outlines sit above both; enemy bullets and the ring of an enemy attack landing are on top at full strength. Secondary blasts (on-hit, corpse and reaction blasts) are a few sparks in the element's colour, never a ring. Damage within 28px and 0.25s adds up in one number, and EXP gems within 70px merge into one.
- **Telegraphs** (`src/systems/Hazards.ts`, drawn in the world in two layers): every heavy enemy attack is announced first. The colour fills sit on the ground under the sprites; the outlines of anything that hurts are drawn again above the crowd and below the hero, so they stay readable with the screen full of enemies. On that upper layer a circle is a 3px solid line on a 6px plum casing at 60% plus a 2px inner ring that grows to meet it as the hit lands, a charge lane shows its two 2px edges, and the toll wave is a 4px pale arc on an 8px casing. On the ground, a circle is a 2px outline at 85% with a 10% fill, and a 24% inner disc that grows to the full radius as the delay runs out; a charge lane is a 16% band with a 32% core that widens during the wind-up. Red means it will hurt, orange is an enemy's death blast, gold is an altar ring (not harmful), cyan is the merchant's ring and blood red the pact stone's (both are places to step into, with the same off-screen arrow). Off-screen objectives get a gold arrow with a plum edge at the screen border.
- **Aiming marks** (same upper layer): four 3px teal corner brackets on a plum casing, the same teal as the menu pointer, never filled. They frame a locked target (its radius + 7px) or the mouse while right-click is held, which also draws a short teal tick from the hero toward the aim. Teal brackets always mean "yours"; they never warn. While right-click is held and an aimable ability is ready, a thin teal ring shows where it would land.
- **Walk arrow** (`Hazards.walkArrow`, only when walking with the mouse, can be turned off): up to three small open chevrons on the aiming marks' teal with a plum casing, 40px to 66px from the hero, pointing the way the hero will walk and never past the pointer. They light up one after another (steady under reduced motion) and turn slate when an obstacle or the arena wall blocks the way. A thin teal ring at the feet means the pointer is close enough that the hero stands still.
- **Blood vials** (on the field): full strength when the hero can use one, 60% alpha while HP is above 90% and the vial is waiting. On the radar and map they are a red-highlight bottle, told apart from the elite square by shape.
- **Rhythm ring:** a 4px gold ring that shrinks around the hero while the next dash link can be pressed.
- **Flair line** (top left under the item row, below the Soul Core count): 17px gold text with the rank and the last move, a 6px gold bar toward the next rank and a 3px pale bar for the time left. Gone when no chain is running.
- **Manual cast gauge** (Stamp of the Hand, `src/systems/HandCast.ts`): a thin ring around the hero fills while the key is held and turns gold for the 0.26s in which releasing hits hardest. On touch screens a third round button appears beside the ability and dash buttons, and its face turns gold at the same moment.
- **Coffins and carts** (`src/systems/Contraptions.ts`): a coffin lid stands as a flat 76×18px slab across the direction of the dash; a cart sits on a straight run of rails so its path is visible before it is used. Both are drawn from the sprite palette and get no danger outline, because they only hurt enemies.
- **Vault** (`src/systems/Vault.ts`): keys and the door are gold like every objective. The room is a gold ring, not red, and its guards-left and seconds-left line takes the event line under the timer.
- **Cast ring** (on the field): a small ring around an enemy that is casting fills over the cast time, green for a heal and purple-highlight for a summon. It invites a dash and never hurts, so it stays off the red used for attacks. An interrupt replaces it with a gold ring and yellow text.
- **Close dodge:** a gold ring and gold text at the hero, and the glow under the hero turns gold for as long as the sure crits last.
- **Under-player HP bar** (`src/scenes/GameScene.ts`): 30px wide, 3px of red on night inside a 2px plum frame, 17px below the hero's centre, same low-HP blink. It duplicates the HUD bar because a thumb can cover the corner on a phone. While the player holds an item whose bonus depends on play, a second 3px teal-highlight strip sits directly under it: the bonus now, as a share of the most those items can give.
- **Eyes in the dark** (`src/systems/DarkEyes.ts`): where fog or a blackout covers the field, enemies' eyes glow through it on the sprite's own eye pixels, plus a one-pixel halo at 28%. Red-highlight for everyone, yellow for elites. They fade in with local darkness, blink every 4.2s (steady under reduced motion), and sit below the telegraphs a boss raises over a blackout.

Bars share one construction: plum frame, night trough, fill, a lighter strip across the top quarter, 2px plum ticks.

### Adding a screen
1. Add the id to the `Screen` union and a template method in `UI.ts`; register it in `render()`.
2. Pick a shell: field (with the side scene) for out-of-run screens, dim for anything over a paused run.
3. Put screen-level choices in a list window (vertical) or a command strip (horizontal) with the pointer class; cards go in the card row.
4. Mark exactly one enabled choice `data-default` and `primary`.
5. Field screens get the header bar with a back button; Esc will click it.
6. Icons come from `src/data/icons.ts`; numbers come from `src/data/`, never computed in the template.
7. Add both languages to `src/i18n/strings.ts`, then check 844×390 and 1280×720, keyboard only and touch.

## Do's and Don'ts

### Do:
- **Do** take every colour from the `:root` tokens in `src/ui/styles.css`, and mirror any new one in the HUD's colour table.
- **Do** build surfaces from the three materials: raised window (3px plum border, light top-left and dark bottom-right 3px inset), recessed navy cell (2px inset, reversed), and the field or scrim behind them.
- **Do** give each screen exactly one `data-default` choice with the pointer class, so Enter always has an answer and the pointer always has a home.
- **Do** keep every tappable row, command and button at 44px or taller on touch.
- **Do** scale 16×16 art by whole numbers with `image-rendering: pixelated`.
- **Do** stroke text in plum when it sits on the field, the scrim or the live game; leave it unstroked inside a window.
- **Do** use `steps()` for any animation, and confirm it disappears under `prefers-reduced-motion`.
- **Do** mark a changed value with bold teal and a selected item with a navy fill.
- **Do** use tabular figures for any number that updates or sits in a column.
- **Do** write both Thai and English strings, and check that Thai tone marks are not clipped by the line-height you chose.

### Don't:
- **Don't** add `border-radius`, blur, `backdrop-filter`, glow, or any shadow that has blur or falls outside its element to UI chrome. (Particle effects inside the game canvas are not UI chrome.)
- **Don't** blend colours in a gradient. Hard-stop gradients that draw a checker, segments or a glyph are fine.
- **Don't** introduce a hex that is not in the palette, and don't rebuild the dark rounded app panel with a purple glow that this system replaced. Purple itself is in the palette: the boss bar and combined-item edge use it.
- **Don't** show two pointers at once, or use the pointer as decoration on something that cannot be chosen.
- **Don't** use teal for anything other than selection, focus and increases.
- **Don't** use `red` or `red-hi` for small text on a window; use `red-text`.
- **Don't** use emoji, an icon font or an external icon package; draw a 16×16 icon in `src/data/icons.ts`.
- **Don't** lift, scale or ease an element on hover.
- **Don't** compute game numbers in a template; read them from `src/data/`.
- **Don't** reuse the logo's stroke-and-drop or its tracked second-language line as a general heading or label style.

### Known limits (shipped, not canon)
These are true of the build and are recorded so nobody mistakes them for rules to extend.
- **Kanit is loaded from Google Fonts**, not self-hosted. The game needs the network for its typeface; offline it falls back to `system-ui`.
- **Two selection idioms coexist.** Settings toggles, language buttons, reroll, banish, equip-title, the skin toggle and back buttons are bevelled buttons, beside the pointer-driven list windows and command strips. Arrow keys do not reach them; Tab does, and they show the teal outline instead of the pointer. Banish has no shortcut key. Which idiom a new control should use is an open question; screen-level choices use the pointer.
- **The HUD is not integer-scaled on screen.** It is drawn in canvas pixels and the whole canvas is scaled to fit, so on a phone (roughly 0.54× before `u` compensates) HUD edges and icons land on fractional device pixels. Only the HTML layer honours the integer rule strictly.
- **Pointer at non-integer sizes.** The 7×7 pointer is 14px (2×) on rows but 12px on the back button and 9px as the inline arrow.
- **Mouse-only rows.** Level-table rows are clickable `<tr>` elements with no focus; the same action is available on the level tabs, which are buttons.
- **Off-palette values.** The danger button's hover (#8f4a43), Phaser's canvas clear colour (#0b0d10) and several colours inside the skill preview canvas (`src/ui/SkillPreview.ts`) are not palette tokens Neither are the merchant ring (#2ce8f5), the pact-stone ring (#e84537), terrain zone colours and elite affix tints, all drawn in the game world.
- **Action buttons are not in the tab order.** They are reachable by pointer and by their keys only; a switch-access user has no way to trigger them.
- **Event line and toasts can overlap on a phone** when a boss bar, an event, a bounty and two toasts are on screen at once (the toasts cover the lines for about 2.4s).
- **Dashed border.** The "held inside a combined item" path chip uses a dashed clay border, the only non-solid border in the system.
- **Merchant on a phone scrolls.** At 844×390 the stock list is taller than the window; the command strip stays pinned and the list scrolls behind it.
- **Route art is a terrain sprite**, not a drawn vignette: one 48px prop per theme stands in for the whole scene.
- **Enemy status tints** (burn, chill, shock, poison, stun) and the cooldown veil's 80%-opacity night are canvas or overlay values, not palette tokens.
- **Unused CSS.** The full-size bevelled button, the standalone primary button, a vertical button stack and a wrapping button row are defined in the stylesheet but appear in no template.
- **Smallest text is 11px** (a superscript in the level table), with 12px used for notes and tab subtitles.
- **The pause button's accessible name** is the hard-coded English word "pause" in both languages.
- **Disabled text** (window-highlight on slate window) is 3.4:1.
