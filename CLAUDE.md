# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Personal portfolio site (vanilla JS + CSS, no framework) built with Vite and `vite-plugin-handlebars`, deployed to GitHub Pages from the **repo root**. Only runtime dependency is `lenis` (smooth scroll). There is no test runner or linter.

## Commands

```bash
npm install
npm run dev       # Vite dev server (root is src/), opens the browser
npm run build     # vite build -> dist/, then DELETES root assets/ fonts/ images/ index.html and copies dist/* into the repo root
npm run preview
npm run media -- --delete   # convert raw Hobbies media from media-inbox/ into static/assets/hobbies/ (see Hobbies below)
```

## Build/deploy quirk (important)

`npm run build` is destructive by design: GitHub Pages serves the repo root, so the built output (`index.html`, `assets/`, `fonts/`, `images/`) is committed at the top level. Those root files are generated — edit `src/` and `static/`, never the root copies, and commit the rebuilt output together with source changes. `vite.config.js` sets `root: 'src/'`, `publicDir: '../static/'`, `base: './'`.

## Architecture

- **Page assembly:** `src/index.html` is a Handlebars template composed of partials in `src/App/partials/` (`{{> about}}`, `{{> work}}`, `{{> projects}}`, …). Section markup lives in the partials, not in index.html.
- **Entry:** `src/index.js` -> `new App()` (`src/App/App.js`), a singleton that creates the Lenis scroller (driven by its own rAF loop), then instantiates every component and section, passing each the DOM node from `utils/selectors.js` (queried once at import time, so partial IDs/classes must match it).
- **Sections** (`src/App/sections/*`) extend `components/Section.js`, which wraps an `IntersectionObserver` (threshold 0.3) and calls an overridable `onEnter()` once per section and, on desktop (>=650px), locks Lenis scroll to the section; each section imports its own CSS from `src/App/css/` and animates with the Web Animations API / `setTimeout` / rAF using shared keyframes in `utils/constants.js`. `src/style.css` `@import`s the per-section CSS.
- **Work + Projects:** all copy lives in `utils/content.js` (placeholder text until the user supplies real content). `vite.config.js` passes it to Handlebars as `context` (`work`, `projects`, `heroLabels` for the small mono margin labels in the About hero, which only show above 1250px wide, and `hobbies` / `hobbiesIntro` / `hobbiesRange`), so `partials/work.html` / `projects.html` (+ `project-art-*.html`) render real HTML at build time, and `components/Overlay.js` reads the same module at runtime. Quality bar is the Awards section: scroll-coupled lerped motion (`sp += (p - sp) * 0.2`), perspective depth, pointer tilt, ink-mask wipes with the orange star riding the edge, and the shared `bezier` for big moves.
  - **Work:** `sections/Work.js` (a `Section`: letter wipe, scroll-scrubbed title card, the 3D "drum" ledger rows, accordion), `components/WorkFloor.js` (perspective floor on the title card), `WorkFigure.js` (animated hairline placeholder art), `css/work.css` + `work-fx.css`.
  - **Projects:** `sections/Projects.js` (4 sticky panels, `--i` offsets, `padding-top: var(--nav-h)` on the stack), `components/ProjectFx.js` (reveals, panel depth, rAF loop), `ProjectMedia.js` (tilt, tunnel, cursor dot), `ProjectArt.js` (placeholder art), `Embed.js` (live thumbnails), `css/projects.css` + `projects-fx.css`.
  - **Detail page:** `components/Overlay.js` (shell: history `#projects/<slug>` captured as `app.initialHash` before `resetToTop`, inert page, `scroll.stop()/start()`, `app.isOverlayOpen` guard in `Section._lockScroll`, page-turn between projects) with `OverlayPage.js`, `OverlayFx.js`, `OverlayArt.js`, `css/overlay.css` + `overlay-fx.css`. Mounted on `<body>` at z-index 500 (nav 99, cursor 999).
  - Keep these hooks stable: `.project-panel[data-slug]`, `.project-media`, `.project-open`, the `Embed` API (`new Embed(frame, opts).mount()/.destroy()`), `#work`, `#work-ledger`, `.work-row`.
- **Hobbies (010–012)**, between Awards and Contact: `partials/hobbies.html` (+ `hobby-media.html`), `sections/Hobbies.js`, `css/hobbies.css`, `components/LetterHover.js` (the Work title's letter hover, reusable). Three "rooms", one interaction per kind of media: rolodex (Viola, photos), a 35mm strip pulled through a gate (Gym, clips), a fanned hand of flip cards (Tennis, both). Each room is a tall track (height from its item count) with a sticky stage; state is derived from scroll each frame and eased, in one rAF loop that runs only while a room is on screen.
  - Copy and media live in `content.js`; all three rooms carry the owner's copy and media. `pending: true` (room) / `storyPending: true` (card) render "(Copy to come)", and an item without `src` renders a hatched placeholder (set `src`, plus `poster` for clips, `srcset` for photos, `w`/`h` for both). Clip sources are `data-src`, attached a screen ahead; one clip plays at a time per room (the frame in the gate, the card in hand, or a face-up card under the pointer), never one on a face-down card. A clip that stops being the one on show goes back to its first frame and starts over next time; pausing (REC/Paused button, leaving the room, another tab) keeps the place. The Tennis hand gives each card a segment of track: it lifts into hand (front, straight, uncovered) while its clip plays, turns over, and its story rests on top until the next card lifts over it. Tennis cards mount each item whole at its own proportions (`--ar` on `.hb-flip`); each card's back is the owner's caption (`story`), which is also the card button's `aria-describedby` (its `aria-label` is the alt text).
  - Media workflow: the owner drops raw files in `media-inbox/<viola|gym|tennis>/` (git-ignored temp drop zone; optional `captions.txt` lines `<file> | <alt>`). `npm run media -- --delete` (`scripts/hobby-media.py`) writes `static/assets/hobbies/<slug>/`, published at `assets/hobbies/…`. Never write media to the root `assets/`: the build wipes it. Photos become 800w/1600w WebP with EXIF orientation applied and all metadata (GPS) dropped. Clips go through `scripts/clip.swift` (AVFoundation, so no ffmpeg needed): H.264 MP4, video only (audio is never read), no metadata, long side <= 1080, 0.6–2 Mbps, <= 10 s, fast start, plus a WebP poster. Originals are deleted only after their outputs verify; the script prints the values to paste into `content.js`. Alt text comes from the owner's captions or a neutral description of what is visible; never invent context. Per-file options: `--start <file>=<s>` takes a long clip's 10 s from that point (pick the moment that matters), `--still <file>=<s>` turns a clip into a photo from that frame (for a "photo" that arrived as a short video); `--long-side 720` suits small displays like the Tennis cards. Name inbox files so they sort in display order (outputs are numbered in name order).
  - Not a `Section` subclass on purpose: `Section` scroll-locks to a section's top on enter, which a tall scrolling section must not do (Projects is built the same way). Reduced motion turns every room into a still layout and plays nothing until asked: film clips get native controls; card clips sit inside the card buttons (controls cannot nest there), so the room's REC/Paused button plays them.
  - Intro background: `components/HobbiesSheet.js`, a rotating contact sheet of the owner's stills (`hobbiesSheet` in `content.js`: viola/gym/tennis in turn, 800w photos and clip posters, square frames with the 1px border). Frames sit on a slow helix, projected in JS and placed with transforms; near ones are sharp and up to .85, far ones blur and fade, so 3–4 are present. Frames are greyscale until pulled. Neither layer (`[data-hb-sheet]`, `[data-hb-sheet-front]`, both `aria-hidden`) takes pointer events: `Hobbies.js` hit-tests the intro, so hovering a frame pulls it forward (larger, full opacity, colour, moved to the front layer), a click scrolls to that room via Lenis, and touch pulls on the first tap and goes on the second. `Hobbies.js` drives it from the same rAF loop: a fine mouse tilts the helix a few degrees, it grows in with the intro reveal, images load a screen ahead and fade in once decoded, and idle drift eases to a stop ~4.5 s after the last scroll/pointer move so the loop sleeps (WCAG 2.2.2). Phones (<= 650px): the first 6 frames as a flat ring between the tags and the headline. Reduced motion: one still pose, pulls are instant. Off screen or in a hidden tab nothing runs.
  - Keep these hooks stable: `#hobbies`, `#hobbies-<slug>`, `[data-hb-room]`, `[data-hb-rec]`, `[data-hb-sheet]`, `[data-hb-sheet-front]`.
  - Known pre-existing bug: `Awards` overwrites `Section`'s `this.scroll`, so every Awards intersect logs `this.scroll.scrollTo is not a function` (Awards never scroll-locks). Not fixed on purpose; fixing it would change Awards behaviour.
- **Shared state:** `utils/state.js` (small flag object).
- Animation is hand-rolled (no GSAP in the code), even though GSAP skills are installed (see below).

## Claude skills in this repo

`.claude/skills/` is committed so every cloud session gets them: the GSAP skills (installed via `npx skills add`, tracked in `skills-lock.json`), `frontend-design`, `impeccable` (manual copy, so its design hook/subagents are not enabled), and four from MengTo/Skills (`cinematic-scroll-storytelling`, `staggered-word-reveal`, `masked-reveal`, `marquee-loop`), plus `web-design-guidelines` from `vercel-labs/agent-skills` (installed with `npx skills add vercel-labs/agent-skills -s web-design-guidelines -a claude-code --copy`; only the Design skill of that repo is installed, since its React and Vercel-deploy skills don't apply to this vanilla-JS, GitHub Pages site), and four from `addyosmani/web-quality-skills` (`performance`, `core-web-vitals`, `accessibility`, `seo`; installed with `-s <name> -a claude-code --copy`; its `best-practices` and `web-quality-audit` skills are not installed), plus `prototype` from `emilkowalski/skills` (variants behind a picker; used for the Hobbies concepts) and `horizontal-scroll-scenes` / `scroll-scrubbed-visual-sequence` from `mengto/skills` (scroll-derived motion).

### Mapping a change (owner requirement)

In the **initial mapping of every change**, before editing, use the `web-design-guidelines` skill: read `.claude/skills/web-design-guidelines/references/command.md` and check the files the change will touch (`src/index.html`, `partials/`, `src/App/css/`, and the JS that builds markup) against it. Fold the relevant findings into the plan and the change itself. Pre-existing issues outside the change's scope are reported, not fixed, unless asked.

Also pull in the matching skill whenever the change touches its area, so the mapping covers it up front:
- `performance` / `core-web-vitals`: animation or scroll code (rAF loops, Lenis), images, video, live-site embeds (`Embed.js`), fonts, or anything that moves LCP/CLS/INP.
- `accessibility`: the nav, the detail overlay (focus, `inert`, Escape, keyboard), accordions, or any new interactive element or media.
- `seo`: `partials/title.html`, meta/Open Graph tags, headings, or page structure.

Where the guidelines conflict with this project, the project wins:
- `DESIGN.md` beats visual rules (paper-and-ink look, no cards/shadows/radius, one orange accent).
- Owner-supplied copy in `utils/content.js` stays verbatim: the skill's copy and typography rules (Title Case, numerals, second person, `…`) apply to UI chrome strings only.
- Rules written for React/Next (`onKeyDown` props, `htmlFor`, hydration, `virtua`, nuqs) don't apply; use the plain-DOM equivalent or skip them.
