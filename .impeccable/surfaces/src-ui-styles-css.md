---
version: 1
slug: "src-ui-styles-css"
primary_target: "src/ui/styles.css"
related_targets: ["src/ui/UI.ts","src/scenes/HudScene.ts"]
---

# Game UI (all HTML screens + Phaser HUD)

Scope: main menu, hero select, tier select, records, settings, level-up, soul-core choice, pause, result, toasts, touch joystick, in-run HUD. Mode: operate. Players on PC and landscape phones read these in seconds mid-run.

Constraints: keep the Kenney Tiny Dungeon sprites and Kanit; Thai and English; 844x390 must work; no emoji icons.

## Direction contract

THESIS: The UI is drawn in the same language as the sprites, a 16-bit cartridge RPG window system. It refuses the dark rounded app panel with a purple glow.

OWN-WORLD: Palette sampled from the sprite sheet (amended after build to the shipped tokens in src/ui/styles.css; every value is a colour the Kenney Tiny Dungeon sheet itself uses, and the field is the game's own graveyard ground from src/data/themes.ts so menu and run share one floor): plum outline #3f2631, slate window #3a4466 with light #8b9bb4 and dark #262b44 bevels, moss field #243020 / #2a3725 checker, ghost teal #43e1b3 for the pointer and gains, potion red #e84537 for HP and danger, clay #eaa56c for tags. Square 3px-outlined stone windows, inset icon cells, segmented bars, 16px pixel icons at integer scale.

STORY: The player sees one game, not an app laid over a game, knows what is selected at a glance, and picks a card.

FIRST VIEWPORT: Checkered moss field with tombstones and the three heroes on the right; top-left the title in heavy bone Kanit with plum outline and drop; below it one stone window listing Play, Records, Settings with the pixel pointer on Play.

SIGNATURE: One teal pixel pointer marks the current choice on every screen: menu rows, cards, hero tabs, level rows.

FORM: 16-bit console RPG window system, candidate 1 of 7; seed:58de909c5aba3149

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
