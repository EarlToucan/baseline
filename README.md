# Baseline

Baseline turns the Programme Template spreadsheet into a web app: products, activities, baselines, flags, Gantt charts, a portfolio roll-up and the Figma CSV export. Everyone sees changes live, and each person keeps their own profiles, which they can share.

It has a Django backend (the database, the spreadsheet's rules, the API and live updates) and a React + Material UI frontend. Everything shown below is made-up demo data.

## How it fits together

![Baseline system architecture: the web app talks to Azure App Service over HTTPS and a WebSocket; the Django REST API saves to PostgreSQL and sends change notes through Redis to the live-update service; Entra ID sign-in, Key Vault and a swappable AI layer sit alongside](docs/media/diagrams/architecture.png)

The browser app talks to one Django server (Daphne) over HTTPS for the API and a WebSocket for live updates. The API holds the spreadsheet rules and saves to PostgreSQL (SQLite on a laptop). When something changes it sends a note through Redis, and Django Channels passes it to every open page. Items marked "planned" (single sign-on and the AI service layer, where an admin picks the model) aren't built yet.

## How it was designed

![The design journey: from the brief to Baseline in 30 wireframe concepts, read left to right, with the chosen option in each column outlined in lime](docs/media/diagrams/design-journey.png)

Baseline went from idea to working app in 30 wireframe concepts over four days. Read the map left to right: where several options were tried they stack in a column, and the lime line follows the one that was chosen. Every comment was logged, lasting preferences became rules in [CLAUDE.md](CLAUDE.md), and each agreed change was built as one pull request, checked with tests and screenshots before merging.

Both pictures were made in FigJam and exported here.

## See it

![A one-minute walkthrough: home, Portfolio, Products, Export and Settings](docs/media/baseline-demo.gif)

The animation above is sped up. The full-quality walkthrough (about a minute, 1920 × 1080) is [docs/media/baseline-demo.mp4](docs/media/baseline-demo.mp4).

| | |
| --- | --- |
| ![Home: the brilliance wall and the three page rows](docs/media/screenshots/home.png) **Home.** The top bar, the brilliance wall and one row per page. | ![Portfolio: every product's workstreams on one sideways-scrolling Gantt](docs/media/screenshots/portfolio.png) **Portfolio.** Every product's workstreams, flags and headline numbers on one Gantt. |
| ![Products: one product's activities, edited in the table](docs/media/screenshots/products.png) **Products.** One product's activities, edited straight in the table; right-click a row to delete it. | ![Products with only ID, Activity and Flag showing, leaving more room for the Gantt](docs/media/screenshots/products-gantt.png) **Products, columns hidden.** Columns > "Just ID, Activity and Flag" gives the chart the room, with baselines and today's line. |
| ![Export: the Figma CSV with filters, plus MS Project and P6 XML](docs/media/screenshots/export.png) **Export.** The 17-column Figma CSV, plus MS Project and P6 XML, all with the same filters. | ![Settings drops down over the page you are on](docs/media/screenshots/settings.png) **Settings.** Drops down from the gear: themes, timeline and naming, profiles and portfolio sharing. |

Screenshots are taken at 1280 × 800 (shown at 2×). [docs/media/README.md](docs/media/README.md) explains how to take them again after the screens change.

## What's where

| Path | What it is |
| --- | --- |
| `backend/programme/models.py` | The nine tables from the [database plan](https://claude.ai/artifact/FUnJcKECtpeF5PsR4tbdB3) |
| `backend/programme/rules.py` | The spreadsheet formulas in Python: variance, flags, quarters, weeks, colours, roll-up |
| `backend/programme/services.py` | Programme roll-up, Figma CSV, and saving an activity (version check, history, live note) |
| `backend/programme/spreadsheet.py` | Importing the .xlsx, and checking Baseline's answers against Excel's |
| `backend/programme/consumers.py`, `live.py` | Live updates over WebSockets, and who-is-here |
| `backend/programme/views.py`, `urls.py` | The API |
| `backend/programme/tests/` | The tests, including the real template as a fixture |

## Try the demo on a work laptop

To see Baseline with made-up demo data (sign in with `demo` / `demo`), without the developer setup below:

- **VS Code and GitHub Copilot**: clone this repo in VS Code and paste the prompt in [COPILOT-PROMPT.md](COPILOT-PROMPT.md) into Copilot Chat in Agent mode. Copilot checks for Python and Node.js, builds the screens and starts it. Needs Python 3.10+ and Node.js 20.19+ on the laptop, no admin rights.
- **GitHub Codespaces** (nothing on the laptop at all): on github.com choose **Code > Codespaces > Create codespace**. It sets itself up (a few minutes the first time), then open the **Ports** tab and click the globe next to 8765.
- **Portable zip** (Windows, Python bundled): `portable/build_copilot.sh` builds a zip with Python bundled, started from VS Code with its own Copilot prompt (no .bat files).

All three use `portable/baseline_portable.py`: one local server on 127.0.0.1 with its own SQLite database in `data/`, loaded with `load_demo` on first start. Delete `data/` to start again from fresh demo data.

## Run it on your laptop

You need Python 3.12 or newer.

```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py import_spreadsheet "programme/tests/fixtures/programme_template.xlsx"
python manage.py createsuperuser                      # your own sign-in, for now
daphne config.asgi:application
```

Then open http://localhost:8000/admin/ to see the data, and http://localhost:8000/api/ for the API (sign in through the admin page first).

With no settings it uses a small SQLite file, which is fine for trying it out. To use PostgreSQL, like Azure will, run `docker compose up -d` and set `DATABASE_URL` (see below).

## Run the tests

```bash
cd backend
pytest
```

The most important test is `test_every_value_matches_excel`. It imports the template and compares every variance, flag, Programme row and Figma Export row with the values Excel saved in the file. GitHub runs all the tests on PostgreSQL for every pull request.

## API

| Address | What it does |
| --- | --- |
| `GET /api/me/` | Who is signed in (creates their first profile) |
| `/api/products/`, `/api/workstreams/` | List, add, change. Deleting a product archives it |
| `/api/activities/?product=1` | List, add, change. Send the `version` you loaded; if someone saved first you get 409 and their version |
| `GET /api/activities/7/history/` | Who changed what, and when |
| `GET /api/programme/` | The Programme tab |
| `GET /api/export/`, `GET /api/export.csv` | The Figma Export rows and CSV. Filters: `include`, `product`, `workstream`, `status`, `type`, `flag`, `from`, `to` |
| `/api/settings/` | The Settings tab (admins change it) |
| `/api/profiles/` | My profiles, plus ones shared with me or everyone. `POST .../copy/`, `POST/DELETE .../share/` |
| `/api/feedback/` | The feedback button |
| `ws://.../ws/live/` | Live updates: send `{"action": "watch", "products": [1]}` and receive a note when anything changes |

## Settings (environment variables)

| Name | What it's for | Example |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection. Blank uses SQLite | `postgres://user:pass@host:5432/baseline` |
| `DATABASE_SSLMODE` | `require` on Azure | `require` |
| `REDIS_URL` | Passes live notes between copies of the app. Blank is fine on one laptop | `redis://localhost:6379/0` |
| `DJANGO_SECRET_KEY` | Signs sign-in cookies. Must be secret in production | a long random string |
| `DJANGO_DEBUG` | `0` in production | `0` |
| `DJANGO_ALLOWED_HOSTS` | The web address(es) it answers on | `baseline.example.com` |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Web addresses allowed to send changes (the site's own https address) | `https://baseline.example.com` |

## Where Azure plugs in

Nothing in the code changes; only the settings above do.

1. **Azure Database for PostgreSQL (Flexible Server)**: create a database and put its address in `DATABASE_URL`, with `DATABASE_SSLMODE=require`. Daily backups and point-in-time restore are built in.
2. **Azure App Service (Linux, Python)**: runs the app with the start command `daphne -b 0.0.0.0 -p 8000 config.asgi:application`. Turn on **Web sockets** in its configuration. Add copies (scale out) as users grow.
3. **Azure Cache for Redis**: needed once there is more than one copy of the app. Put its address in `REDIS_URL`. For very large numbers of open pages, Azure Web PubSub can take over holding the connections.
4. **Azure Key Vault**: holds `DJANGO_SECRET_KEY` and the database password. App Service reads them as settings.
5. **Microsoft Entra ID**: single sign-on replaces the local passwords, and an Entra group can decide who is an admin. This gets added with the screens.

## Licence

Baseline is **source-available, not open source**. You're welcome to read the code, run it, and change it for personal use, study, research, or at a charity, school or public body. You **may not use it commercially** (for example selling it, hosting it as a paid service, or using it to run a business) without written permission from the author.

The full terms are the [PolyForm Noncommercial License 1.0.0](LICENSE.md). If you'd like to use Baseline commercially, get in touch with James Middleton through GitHub ([@EarlToucan](https://github.com/EarlToucan)).

Copyright (c) 2026 James Middleton.
