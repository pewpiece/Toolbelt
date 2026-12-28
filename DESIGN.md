# Toolbelt v1.1: design language "Paper & Ink"

Status: **proposed, awaiting sign-off.** Nothing here is built yet. Mockups: `design/mockups/index.html`
(open in a browser) and `design/mockups/overview.png`. Colour contrast figures below were computed, not guessed.

**Theme statement:** calm, bookish, techy: a well-kept notebook that also happens to run commands.
**Dials:** balanced boldness, comfortable density (airy reading, tight code), offline-first.

## 0. Decisions already made
- Browse feed is the new Home (offline, everything computed on the phone).
- The existing 660 commands stay, restyled as "slips" (section 6.3) and linked to notes.
- Notes (plain-language explanations) sit next to commands. You can also write your own notes.
- Quotes get their own tab/button and a different, full-screen UI.
- Content is built in waves (section 9); plain, simple English with jargon explained.
- Defaults accepted for the open questions: own notes yes; Windows + Mac + Linux shortcut switch (Windows first);
  I pick about 30 books to start; order: AI, ML, Developer notes, Shortcuts, Communication and Presentation, Books, Quotes.

## 1. Themes and colour
Three reading themes; all text and UI pairs pass **WCAG AA (4.5:1)**. Weakest measured pair per theme:
Paper 5.22 (accent on background), Ink 6.50 (muted on surface), Sepia 4.94 (accent on soft accent); body text is 9.8 to 14.9.
`theme.test.ts` recomputes every pair on each run and compares these tables with the code.

| Token | Paper (light) | Ink (dark) | Sepia (reading) |
|---|---|---|---|
| `bg` | `#F5F0E6` | `#11151C` | `#EADFC8` |
| `surface` | `#FCFAF5` | `#181D26` | `#F1E8D4` |
| `sunken` | `#EDE6D8` | `#0D1117` | `#E0D3B8` |
| `text` | `#1E2430` | `#E8E4DA` | `#3B2F20` |
| `muted` | `#5A6170` | `#9AA1AD` | `#645340` |
| `rule` | `#D8CFBD` | `#2A313D` | `#CFC0A0` |
| `accent` | `#1F6F6B` | `#6FC3BB` | `#714718` |
| `onAccent` | `#FFFFFF` | `#0B1514` | `#FFFFFF` |
| `accentSoft` | `#D9EBE7` | `#1C3A3A` | `#DCC9A2` |
| `highlight` (margin notes) | bg `#F3E2B3` / text `#5C3D05` | bg `#3A3016` / text `#EBCB80` | bg `#E8CF8E` / text `#4A3208` |
| `danger` | `#A23B2C` | `#E58B7B` | `#9A3322` |
| `code` (terminal strip, all themes) | bg `#1B2230` / text `#E9E4D8` | bg `#0D1117` / text `#E8E4DA` | bg `#2B2418` / text `#EFE6D2` |

Entry-type colours (the left rule of a slip): command = `accent`, snippet = amber `#B8741A`, checklist = violet `#7A5C9E`.
Syntax colours inside code strips: prompt `#7FD1C7`, flags `#9CC8F2`, comments `#8A93A3`, variable chips gold `#EBCB80` on 18% gold.

**Quotes canvases** (own palette, text `#F2EBDD`, accent gold `#E3B964`, muted `#BDB39C`; all AA):
dusk `#243447` (All, Focus), moss `#2C4538` (Craft), clay `#51352C` (Resilience), plum `#3A2D4A` (Learning),
slate `#2B313C` (Tech), sand-ink `#3B3326` (Reflection). Each canvas is a flat colour (a gradient was dropped to keep the page calm and the code small).

## 2. Type
One family, **IBM Plex** (SIL OFL licence, bundled in the app so it works offline; six TrueType files, about 1 MB before the APK's own compression).

| Role | Face | Size / line height |
|---|---|---|
| Display (feed greeting, quote) | Plex Serif 600 / Italic | 30 to 35 / 1.15 to 1.38 |
| Note title (h1) | Plex Serif 600 | 29 / 1.2 |
| Section heading (h2, h3) | Plex Serif 600 | 20 to 24 / 1.25 |
| **Reading body** | Plex Serif 400 | **18** / **1.65**; user setting 16 to 22 |
| UI body, labels, buttons | Plex Sans 400, 500, 600 | 14 to 16 / 1.4 |
| Caption, eyebrow | Plex Sans 600, uppercase, 0.12em | 11 to 12 |
| Code | Plex Mono 400, 500 | 13 / 1.55 |

Scale ratio 1.2 on a 16 base. Reading column is capped at 640 px on tablets. Font-size setting scales the reading text and UI together.

## 3. Layout, shape, motion
- Spacing 4 / 8 / 12 / 16 / 20 / 24 / 32 / 48. Screen gutter 20.
- Radius: 4 (slip left edge), 10 (code, inputs), 14 (cards), 99 (chips). No sharp-vs-bubbly mixing within one component.
- Depth: hairline `rule` borders instead of shadows, like paper on paper. One soft shadow only for floating controls.
- Motion: 180 to 240 ms, ease-out, fades and short slides only; no bounce, no parallax. Honour "reduce motion". No haptics (VIBRATE stays blocked).
- Touch targets at least 44 px; every icon button has an accessible label.

## 4. Navigation (five tabs)
**Feed · Library · Quotes · Saved · Settings.** Quotes is deliberately set apart: an accent-soft pill behind its glyph in the tab bar,
plus a "Quote of the day" card on the Feed that opens it. Icons: Feather set via `@expo/vector-icons` (ships with Expo; no new native code).
- **Library:** browse everything by topic, level, type. Full-text search over notes, commands, shortcuts, books and quotes.
- **Saved:** bookmarks, favourite quotes, collections, your own notes, reading history.
- **Settings:** theme (Paper / Ink / Sepia / system), reading size, shortcut OS, packs and import, backup (as today).

## 5. Feed (Home), top to bottom
1. Greeting by time of day + search field.
2. **Tip of the day** (a command or concept, chosen by date so it is stable all day) with one-tap copy.
3. **Continue learning:** the track you are in, progress bar, next note.
4. **Browse by topic:** tiles for AI, Machine learning, Developer notes, Shortcuts, Communication, Presentation, Books, and more.
5. **Pinned** (Study & Career first), **Quote of the day** teaser, **On the bookshelf**, **Quick wins** (reshuffled daily),
   **Collections**, then **More to explore**: a long, lazily loaded stream, so the Feed keeps scrolling.
Everything is generated locally from the library and your history. Horizontal rows show about 10 items; only the stream is long.

## 6. Components and screens
### 6.1 Note reader (new core screen)
Fixed anatomy, so every note is skimmable and never reads like jargon:
**In one line → Why it matters → How it works → Example → Common mistake (margin note) → Go deeper / Related.**
Header shows topic, **level** (Basics / Intermediate / Advanced), reading time. Reading progress bar, font-size and Sepia toggle, bookmark.
Dotted-underline terms open a one-sentence glossary card. Your own notes can be attached to any note, command or book.

### 6.2 Tracks (learning paths)
An ordered list of notes from Basics to Advanced with a progress bar and "next up". Example: "Machine learning from zero", 12 notes.
Progress is a quiet checkmark, no streaks or pressure.

### 6.3 Command "slips" (the 660 existing entries, restyled)
Card with a 4 px coloured left rule by type, title in Plex Sans 600, a one-line plain-English description, then a dark terminal strip
with a `$` prompt, syntax colouring and a copy button. `{{variables}}` appear as gold chips. Checklists keep real checkboxes.
Behaviour is unchanged: Copy, fill-in form, pin, use count. Each command can link to the note that explains it.

### 6.4 Shortcuts
Grouped by app, rendered as keycaps. Segmented control **Windows / Mac / Linux**, remembered. "Shortcut of the day" on the Feed.

### 6.5 Books
Typographic covers (colour + title, no image files). A book page has: one-line verdict, who it is for, 5 to 8 key ideas,
"what to try this week", and your own notes. Summaries are my own words, never the book's text.

### 6.6 Quotes (separate page, different UI)
Full-bleed canvas, one quote per screen in large italic Plex Serif, swipe vertically. Category tabs (All, Focus, Craft, Learning,
Resilience, Tech, Reflection), favourite and copy, source line when known, position indicator. Quote of the day.
**Quote policy:** only quotes I am confident are correctly attributed; public-domain authors preferred; widely misattributed
lines are excluded; each quote carries a source where one exists.

### 6.7 Empty, loading and error states
Calm copy, one action each ("Nothing saved yet. Tap the bookmark on any note."). First launch shows a short welcome and a progress
line while content installs.

## 7. Content model
Entry types (all searchable, all offline): **Note**, **Command / snippet / checklist** (existing), **Shortcut**, **Book**, **Quote**,
**Term** (glossary), **Track**. Notes carry: topic, level, reading minutes, tags, related ids, "check current docs" flag for fast-moving areas.
**Data change (migration 2, additive):** new tables for notes, shortcuts, books, quotes, terms, tracks and track steps, user notes, bookmarks
and progress; FTS extended to the new text; pack format v2 gains these sections. Existing items, pins, use counts, collections and backups keep working.

## 8. Niches
**Yours:** AI · Machine learning · Communication · Presentation · Books · Quotes · Laptop shortcuts · Developer notes.
**Recommended additions, in order:** Learning and productivity · Computer science fundamentals · Maths and statistics for ML ·
Writing and documentation · System design and security basics · Career and interviews · Mental models and ergonomics.

Starter track outlines (to be refined with you):
- **AI:** what AI is, models and data, prompts, how chat assistants work (tokens, context), limits and hallucinations, tools and agents, safety and ethics, evaluating AI output.
- **Machine learning:** the idea, data and features, train/test, linear and logistic regression, trees and forests, overfitting, metrics, neural networks, deep learning basics, NLP and vision overview, deployment basics.
- **Developer notes:** how the web works, Git mental model, APIs and HTTP, databases, testing, debugging, clean code, architecture patterns (links to the commands).
- **Communication:** clear writing, emails, feedback, meetings, listening, difficult conversations, asking good questions, async communication.
- **Presentation:** structure a talk, slides that work, storytelling, delivery and nerves, demos, Q and A.

## 9. Delivery plan
| Wave | Release | What |
|---|---|---|
| 1 Foundation | v1.1.0 | Themes + Plex fonts, five-tab shell, Feed, note reader, slips, shortcuts, Quotes page, tracks, bookmarks, your own notes, migration 2; first content (about 12 notes per niche, 60 shortcuts, 30 books, 150 quotes) |
| 2 Depth | v1.2.0 | Notes toward 30 per niche; Advanced tracks; glossary growth; more books and quotes |
| 3 Extras | v1.3.0 | Optional flashcards and self-checks, recommended niches, widgets or reminders if wanted |

## 10. Honest limits
- Content is written by me from my own knowledge: accurate to the best of my ability, not a replacement for primary sources. Fast-moving AI topics are flagged "check current docs".
- Book pages are original summaries; quote sources are given where known.
- The app is already about 100 MB (all CPU architectures); adding fonts and text barely changes that. Splitting by architecture can shrink it later.
- Nothing is verified on a device until built and installed; the mockups are HTML, not the app.

## 11. Open items for sign-off
1. Do you approve the **Balanced "Paper & Ink"** direction, the five tabs, and the Feed order?
2. Anything to change in the mockups (colours, type size, wording, tab names)?
3. Are the starter track outlines (section 8) the right topics, and should any recommended niche move up?
