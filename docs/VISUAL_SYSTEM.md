# ClassPlay visual system

ClassPlay uses **Frosted words**: light frosted-glass panels over a fixed layer of huge greetings in the languages ClassPlay supports. The glass blurs the product's own raw material instead of generic gradient blobs.

## Frosted words

Every screen uses it: landing, library, editor, Community, game hub and games, homework, classes, student area, sign-in, account and live rooms.

- `glass.css` — shared foundation, loaded globally after `studio.css`: `:root` tokens (`--cp-*`, `--glass-*`, `--fx-*`), the `.frost-page` host, `.frost-backdrop`, `.glass` panels, `.fx-btn*`, `.fx-icon-btn`, `.fx-menu`, `.fx-chip`, `.fx-brand`, `.fx-nav`, card tones (`.fx-tone-*`) and cover content (`.fx-cover-words`).
- Page layout lives next to it by responsibility: `landing.css`, `library.css`, `community.css`, `editor.css`, `play.css` (hub, play shell, light and night stages), `auth.css`, `account.css`, `student.css`, `workspace.css` (classes), `live.css`, plus one file per game world.
- Components: `components/frost/FrostBackdrop`, `PublicNav`, `FxBrand`, `WordCover`. Card tone and cover words come from `lib/card-cover.ts`; each game's tone from `gameTone()` in `lib/landing-games.ts`.
- Games play on the light stage unless their world is set at night: `NIGHT_STAGE_MODES` in `lib/game-catalog.ts` lists those (they get `.frost-night`).

Rules:

- A page opts in by putting `frost-page` on its root and rendering `<FrostBackdrop />` first. The canvas colour moves to `<html>` so the fixed backdrop stays visible behind every panel.
- Write `backdrop-filter` **without** a `-webkit-` copy: the CSS pipeline keeps only the last of the pair and Chromium ignores the prefixed one, which silently disables the blur.
- Every tone uses one foreground rule: labels in ink, accents in the tone's deep shade (`--tone-deep`) on white frosted tiles. Never switch between white and dark text per colour.
- Card covers show what is inside the activity (its first words via `WordCover`), not an abstract icon.
- Keep cards short: cover, title, one meta line, one primary action, secondary actions as icon buttons or an overflow menu.

## Base layers

Older structural styles still load first and the frosted files override them.

Visual code for screens not yet migrated has three explicit layers, loaded in this order from `src/app/layout.tsx`:

1. `globals.css` — stable layout primitives and base component structure.
2. `features.css` — structural styles for product features such as auth, media, settings and Connected Classroom.
3. `studio.css` — the official ClassPlay brand/theme and the only place for visual overrides.

Do **not** create versioned override sheets such as `identity-v2.css`, `identity-v3.css`, `v03.css` or `studio-v2.css`. Refine the appropriate semantic section of `studio.css` instead. If a visual area becomes too large to maintain comfortably, split it by responsibility (for example dashboard, games or live), not by chronological version.

## Product tokens

The canonical palette and compatibility aliases live at the top of `studio.css`. New components should prefer `--studio-*` tokens instead of hard-coded brand colors when the color has a reusable semantic role.

Current core direction:

- violet: structural brand field
- lavender: page/canvas environment
- white: working surfaces and sheets
- charcoal: primary ink and high-contrast controls
- lime: ClassPlay signature accent and primary playful highlight
- blue, coral, mint and yellow: supporting game/state accents

## Icons

UI icons use Bootstrap Icons through `AppIcon`. Do not use emojis as product-interface icons. Emojis remain valid inside teacher-authored activity content.

## Game modes

Presentation metadata for game modes lives in `src/lib/game-catalog.ts`.

When a new mode is added, define its name, icon, visual class and context-specific descriptions there, then consume that catalog from Landing, Dashboard, Editor and Game Hub. Do not duplicate mode metadata inside components.

## CSS rules

- Prefer reusable tokens and component classes over one-off inline visual constants.
- Keep structural/layout rules in the base/feature layer when they are required independently of the theme.
- Keep brand colors, shadows, radii and visual states in `studio.css`.
- Avoid specificity escalation. `!important` is acceptable at the boundary where the official theme intentionally overrides a stable base/feature rule, but it should not be used to fight another theme file.
- Remove obsolete markup and selectors when a visual element is retired.
- Respect `prefers-reduced-motion` for non-essential animation.
- Preserve projector readability and strong contrast in game/live views.

## Review checklist

Before merging a visual change:

- verify dashboard, editor, mode picker and at least one local game;
- verify live host and student views;
- verify desktop and mobile layouts;
- verify no interface emoji was introduced;
- verify new game-mode metadata is not duplicated;
- run engine tests, live/security tests, typecheck, lint and production build.
