# Project context for Claude

Claude reads this file at the start of every session, so keep it short and current. When James gives feedback that should apply from now on, it becomes a rule here (see "Rules from feedback").

## What this is

A proof of concept that turns the Programme Template spreadsheet into a web app: products, activities, baselines, flags, a per-product and portfolio Gantt, and a Figma CSV export. Single user (James) for now. Name: Baseline (chosen by James, 27 Nov).

## Stack

- Frontend: React + TypeScript (Vite) with Material UI (MUI) v9. Every screen is built from MUI components, styled only through theme.ts (no one-off colours or fonts in components). Custom pieces such as the Gantt chart are built from MUI primitives (Box, Stack) using theme tokens.
- Backend: Django + Django REST Framework in `backend/`, Django Channels for live updates. PostgreSQL when `DATABASE_URL` is set (Azure Database for PostgreSQL in production); SQLite when it isn't, so it runs with no setup.
- Database plan: https://claude.ai/artifact/FUnJcKECtpeF5PsR4tbdB3. Spreadsheet formulas live in `backend/programme/rules.py`; nothing calculated is stored.
- Built Azure-ready: all settings from environment variables, nothing machine-specific in code.

## Commands

Backend, from `backend/`:
- Install: `pip install -r requirements.txt`
- Set up the database: `python manage.py migrate`
- Load the spreadsheet (empty database only): `python manage.py import_spreadsheet "path/to/Programme Template.xlsx"`
- Load the made-up demo data (3 digital/nuclear portfolios, 12 products): `python manage.py load_demo` (add `--replace` to swap out what's there; users and profiles stay)
- Run backend: `daphne config.asgi:application` (serves the API and the live-update WebSocket on port 8000)
- Run tests: `pytest` (add `DATABASE_URL=postgres://...` to run them on PostgreSQL, as CI does)

Frontend, from `frontend/` (needs the backend running):
- Install: `npm install`
- Run: `npm run dev`, then open http://localhost:5173 (passes `/api` and `/ws` to Django on port 8000)
- Tests, lint and build: `npm test`, `npm run lint`, `npm run build`
- Screenshot check: Playwright at 1920 and 1280 wide before every pull request (desktop only, see rules)

## Non-negotiables

- The CSV export matches the spreadsheet's "Figma Export" sheet exactly: 17 columns, same names, same order, same formats.
- Calculations match the Excel formulas exactly (working-day variance, the five flags, quarters, week numbers, roadmap roll-up), quirks included. `test_every_value_matches_excel` imports the template and compares every value with what Excel saved; it must always pass.
- Every activity save goes through `services.save_activity`: it checks the version (no lost edits), writes history and sends the live-update note.
- Status colours are the Settings sheet hex values (#BEDAE5, #3F32F1, #05E560, #FF2929, #BE02F8). They are also the company brand primaries.

## Design

- Palette: https://claude.ai/artifact/7wxLzHHBwwFjJZyYXCqKXb (ice #F2F8FA paper, navy #192D38 ink, slate #5A6D7A, lime #B9FF00 for "now").
- Brilliance arcs: hard-edged concentric steps #B9FF00 #94CE0D #7BAE16 #537924 #39572D on navy. Decoration only, never on data.
- Layout: hairline-ruled Swiss grid (inspired by grids.obys.agency). Rules, not cards and shadows.
- Font: Inter Tight as a stand-in. The brand font Bienvenue gets added after the POC.
- On the home page the top bar takes the wall's navy and has no rule under it, so bar and wall read as one surface. (28 Nov)
- Logo (chosen 27 Nov, version L11): BASELINE in caps, letters opened up (+8% tracking), cut horizontally through the middle. BASE stays whole; the top half of LINE sits 15% of a letter ahead. A line runs from the B to 150% of the word width. Page: https://claude.ai/artifact/Uwqy5KNUCv2RsZC2jsQk5G
- The logo line colour follows the current page: Home = the text colour, each page = its page colour, Settings = the action colour (lime). Red is never a page colour; it's kept for warnings.
- Top bar (agreed 27 Nov): logo top left (click goes home), its line runs to the right edge. On the line, left to right: feedback, settings gear, profile. No page links and no date in the bar. Version label (`v` + package.json version) under the line on the right.
- Each destination has one place to reach it. Settings lives only in the gear.
- The top bar is 52px: the line cuts the logo through the middle (L11, LINE staggered); three square buttons stand on top of the line at the right and show their name on hover; version label under the line. (28 Nov)
- Screen space is precious: elements must earn their place. Navigation is a true vertical carousel: every page is a full-size panel in one stack, and choosing a page slides the stack so the page arrives at its final size (no morphing). Other pages show as thin tabs (a quarter of the bar height), passed ones at the top and upcoming ones at the bottom. Tabs fade out fast when you leave and back in after the slide.
- Must look bespoke, never generic or templated, even though it's built on MUI. Override MUI defaults through the theme (square buttons, square paper, rules not shadows).

## Figma

- `frontend/src/theme.ts` and `frontend/src/colours.ts` are the single source of truth. Their tokens are mirrored as Figma variables with the same names.
- Screens are pushed to Figma as editable frames with the Figma connector. Component names match MUI names (Button, Chip, AppBar, Table) so they line up with the MUI for Figma kit.
- Don't rely on the Material UI Sync plugin. MUI suspended it in 2024.

## How we work

- Design history: before starting a new concept, freeze the current one into /mnt/project-files/design-evolution/concept-N/ (wireframes.html plus PNGs of every page at 1280/820/390, 2x) and add a row to its README. James copies these into a "Design evolution" page in Figma.
- Versions: the wireframes were labelled "Concept 1" to "Concept 27". The real app uses semantic versions from `frontend/package.json` (v0.3.0 now; v1.0.0 at the first real release).

1. Plan first: describe the change and get James's OK before writing code.
2. Check your own work before showing it: run the tests, take screenshots, and fix what you see (aim for 2 to 3 passes).
3. One branch and one pull request per change, with a plain-English summary of what changed and why.
4. Log every piece of feedback in FEEDBACK.md. If it's a lasting preference, add it below as a rule too.

## Rules from feedback

- Agree a low-fi wireframe before building any page: https://claude.ai/artifact/X8E6yUfbfmoHR4qzWWAA9U
- Desktop only for now (28 Nov): design and check at 1280 and 1920. Phone and tablet are paused as scope creep; leave the existing layouts in place but don't extend or test them. (Replaces the earlier desktop/tablet/phone rule.)
- Landing page keeps the Obys Grids feel (hairline rules, numbered index), but the giant wordmark and column grid have been replaced by the brilliance wall.
- Explain things plainly. James is learning how his developers work, so say what you're doing and why.
- Use the Ponytail skill at "lite" level for backend code only, not for design work.
- Name ideas should feel like programme, portfolio, roadmap or Gantt tools.
- The landing page fits on exactly one screen on every device: top bar, brilliance wall (which stretches to fill) and the index rows. No intro blocks, tagline bar or separate call to action. (27 Nov)
- Animated visuals only run while someone interacts with them, stop when idle, respect reduced motion, and are built on the GPU (WebGL shader) in the real app, not as SVG filters. (27 Nov)
- Settings drops down from under the top bar over the page you're on, pushing it down under a light dim (28 Nov; replaces the half-height carousel panel). It holds Theme (4 built-in themes plus 4 custom slots), Timeline and Profile; products are managed from the Products page's product menu. The gear is the only way in; Done saves and closes, the gear or a click on the dimmed area closes without saving. The home page never scrolls. Feedback is a popup; profile is a drop-down with Admin, User guide, SharePoint and Log out. (27 Nov)
- Every icon button toggles: a second click closes what the first opened (gear, feedback, profile). (27 Nov)
- Protect screen space: a page's filters, actions and headline stats share its title bar; no separate filter or summary rows. (27 Nov)
- Lists show everything by default (all products), with filters to narrow. (27 Nov)
- Default colours: Deep navy #12222B, Sky #BEDAE5 text, lime #B9FF00 for actions and today, status colours for bars and flags (in progress #7D74FF on dark, completed #05E560, not started Sky, milestone #D77BFF, behind #FF2929). (27 Nov)
- Page colours: Portfolio Sky #BEDAE5 (navy text; no line between it and the wall), Products blue #3F32F1 (white text), Export lime #B9FF00. Used to fill each page's home row, page bar and thin tab. (27 Nov)
- The landing wall scales with the monitor: band height follows screen width, capped by the height available; always fills the screen without stretching. Check large monitors (1920+) as well as laptop, tablet and phone. (27 Nov)
- The dark colour version is the standard look. No light/dark button; people change any colour (background, text, action, page and status colours) in Settings > Colours, from the palette's standard colours or a custom one. Text on a coloured surface is chosen automatically (navy or white) for contrast. (27 Nov)
- Thin carousel tabs grow to a full bar on hover and slide to their page on click; neighbouring tabs stay thin and move out of the way. (27 Nov)
- Keep it simple: the app creates programmes and keeps track of them. No "who's looking at what" (no presence initials or editing markers). Saves by others still refresh open pages automatically. (28 Nov)
- Sharing is by portfolio (agreed 28 Nov, built in v0.3.0): each product belongs to one portfolio; sharing a portfolio with someone (view, or view and edit) gives them all its products; admins see everything. Portfolios are shared from Settings > Portfolios. Profiles are personal colours and filters.
- Settings > Timeline and naming has "Call them: Products / Projects" for the whole app (28 Nov). Every screen reads the word from `frontend/src/words.ts`; the CSV and XML exports keep the spreadsheet's column names.
- Buttons are square everywhere (no pills). (28 Nov)
- The home wall and everything else take their colours from the theme; the lime (action) band always runs through the middle of the wall. Home rows: number in the margin, page name lined up with the logo, recent items in fixed columns that line up row to row, a selector on the right. Recents are per person. (28 Nov)
- Feedback can include a screenshot of the page (taken as the popup opens, shown as a thumbnail, untick to leave out). (28 Nov)
- Gantts (Portfolio and Products) scroll sideways inside the page: the table stays put on the left while it leaves room for the chart, every month is 64px, the header is Year / Quarter (following the financial year) / Month with every other quarter a lighter tone, and the chart opens with today in view. Rows scroll down only when they don't fit. (28 Nov)
- Flags fill their whole table cell (option A). % complete: done part solid, the rest a lighter shade of the same colour. Baseline: a solid upright line at the baseline end (no bracket ends, 28 Nov); red with a line on to the real end when late, green with a line back to the real end when early. Anything in the chart that scrolls under the table is hidden behind it. (28 Nov)
- Products are edited in the table (no side panel): every field is a cell under Details, pasting a column or block from Excel fills down and across, "Depends on" takes links like "P1-02, P1-03 SS +2", and hovering the line between rows offers a plus to add a row there (codes below move down; history and links follow the activity). Hovering a bar lights what it depends on and outlines its critical path. (28 Nov)
- Export offers three formats: the Figma CSV (unchanged), MS Project XML and Primavera P6 XML, all with the same filters. The XML files are one-off handovers to a planner, not kept in sync. (28 Nov)
- Feedback rounds go through the review board (https://claude.ai/artifact/Hs8uwDPMSvEy68yrKcZFzX) or the wireframes page: James pins comments, each round republishes fresh screens. (28 Nov)
- The landing-page wall visual (the moving glass) is parked: work on it last, after the platform screens. (28 Nov)
- The home wall glass is "Tremor" (29 Nov): solid and straight on the left (certain), wobbling more and more to the right (uncertain), like a line drawn with a shaking hand. Refraction of the colours only, no fog.
- Rows in Products are deleted by right-clicking the row and choosing Delete row; a second click confirms, and there's no undo (29 Nov).
- Critical-path hover is built in the browser (fast for thousands of rows); don't move it to the server without a reason. (28 Nov)
