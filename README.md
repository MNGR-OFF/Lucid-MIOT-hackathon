# Lucid: universal travel and hospitality platform (pilot city: Marrakech)

Lucid is built for the Codex AI Hackathon, AI WEEK 2026, Thématique 2 — Hospitalité. **Lucid is not a Marrakech app.** Every city is a data pack (stays, places and menus, taxi fare rules, phrases, currency, language); this prototype ships the Marrakech pack as its pilot. The UI says so in the destination picker, Settings → City and the footer.

It has three areas:

- **Explore**: an interactive map of restaurants (tap one to read its menu and prices), shops, activities, sights, hotels and riads, with an AI place finder ("vegetarian dinner in the Medina under 100 MAD").
- **Stays** (Hôtellerie): search and book 10 hotels and riads (2★ budget to 5★ resort), then **My Stay**, where a guest reports issues and asks for cleaning, a chauffeur, the concierge or feedback. Staff and managers get their own workspace (in French).
- **Guide**: navigation with a camera mode, flights (33 cities, 16 airlines), an anti-scam taxi fare check, translation, live captions and image descriptions.

**Settings** (gear in the top bar) changes the app language (11 languages, Arabic and Darija right-to-left) and the read-aloud voice for each language.

An OpenAI agent, built with the **OpenAI Agents SDK** (`@openai/agents`), handles three workflows. Property discovery calls the `search_catalog` tool. The city explorer calls `search_places` and `get_menu`, and only recommends places the tool returned. In-stay service calls `get_stay_context` and `create_service_ticket`. The server owns prices, inventory, reservations, tasks and revenue.

See [docs/WRITEUP.md](docs/WRITEUP.md) for the jury write-up and [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) for the 2–3 minute walkthrough.

## Run it

**On Windows, double-click `start-lucid.bat`.** It checks Node.js (and offers to install it with winget), installs packages, creates `.env`, downloads the offline translator and voices the first time (about 1.3 GB; later runs skip this), starts the app and opens it in Microsoft Edge. Close the window to stop. Run `start-lucid.bat reset` to also restore the showcase data.

By hand, on any system (Node.js 22.13 or later; 24 recommended). Persistence uses the `node:sqlite` module built into Node, so there is no database server to install.

```powershell
npm install
npm run models           # one time: offline translator + voices, about 1.3 GB
copy .env.example .env   # then paste OPENAI_API_KEY into .env
npm start                # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm start` | Starts the app on `PORT` (default 3000). The database is created and seeded on first run at `data/lucid.db`. |
| `npm run reset` | **Restores the clean showcase state** (drops and reseeds all data). Also available as a button on `/#/demo`. |
| `npm test` | Runs the end-to-end API tests against a separate test database. |

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `OPENAI_API_KEY` | For the live agent | API key from platform.openai.com. Without it the app runs in a clearly labeled rule-based fallback. A ChatGPT Plus subscription does **not** include API access. |
| `OPENAI_MODEL` | No | Model for all agents. Empty means the Agents SDK default. Recommended: `gpt-6.1-terra` (good quality, about half a cent per request). |
| `OPENAI_REASONING` | No | Reasoning effort: `low` (default, fast enough for a live demo), `medium` or `high` (slower, more careful). |
| `AI_DISABLED` | No | Set to `1` to force the fallback, for rehearsing the offline path. |
| `APP_NAME` | No | Product name shown in the UI (default `Lucid`). |
| `PORT` | No | Default `3000`. |
| `DEMO_STAFF_PASSWORD` | No | Password for the seeded staff accounts (default `demo1234`). |
| `DEMO_RESET_KEY` | No | Allows reset from another machine. From localhost, reset always works. |
| `TZ` | No | Timezone used for "today", e.g. `Africa/Casablanca`. |

City, currency and language defaults live in `server/guide.js` (`CITY`) and can be set through `CITY_NAME` and `CURRENCY`.

## Demo access

Open **`/#/demo`** for the labeled demo entry point. All people listed below are fictional.

| Role | Login | Notes |
|---|---|---|
| Guest | `LUC-DEMO01` + `sarah@example.com` | Hôtel Amandier, currently staying |
| Guest | `LUC-DEMO02` + `kenji@example.com` | Riad Les Trois Citronniers (used for the ownership test) |
| Staff (maintenance) | `youssef@amandier.demo` / `demo1234` | Hôtel Amandier |
| Manager | `salma@amandier.demo` / `demo1234` | Hôtel Amandier: analytics and announcements |
| Manager | `karim@citronniers.demo` / `demo1234` | Riad |

The guest session and the staff session use separate tokens, so one browser can keep **a guest tab and a staff tab open side by side**.

## What still needs an OpenAI API key

Only the AI agent: natural-language stay search, the Explore place finder (falls back to keyword rules), smart issue triage, concierge answers to free questions, feedback analysis and photo descriptions for blind travelers. Each one falls back to labeled rules or samples without a key. Translation, read-aloud and the app language do **not** need a key (with a key, interface strings are translated by the agent, which reads more naturally).

## Verify the live OpenAI integration before the jury

1. Put the key in `.env` and restart with `npm start`. The console prints `AI agent: live`, and **Settings → AI assistant** shows **AI agent live**.
2. On `/#/demo`, click **Run an end-to-end agent check**. A pass reads "Live agent answered and called `search_catalog`".
3. Run the showcase search (`/#/demo` → *Run the showcase search*). The answer card should be tagged **OpenAI agent** and list its tool calls.
4. In My Stay, report "The AC in my room is not working". The reply lists `get_stay_context → …` and `create_service_ticket → TCK-…`.
5. In the staff workspace, **Journal IA** lists every tool call with mode `OpenAI`. If a call fails, the last error appears there and the app falls back automatically.

## What is live, what is sample

| Integration | Status |
|---|---|
| Booking, inventory, cancellation, tickets, staff updates, analytics | **Live**: persisted in SQLite and covered by `npm test` |
| OpenAI Agents SDK (discovery, in-stay service, concierge, feedback, translation, image description) | **Live, verified 3 Dec 2026** with `gpt-6.1-terra` at low reasoning effort: showcase search, French riad search, AC report → high-priority French task, vague report → one follow-up question, Darija report → Darija reply, concierge, feedback linked to an open ticket, translation, and a staff note translated back to the guest. Typical replies take 2–11 s; the first call after a restart is slower. |
| Map tiles and walking routes | **Live public services**: OpenStreetMap tiles and the routing.openstreetmap.de foot router. Falls back to a labeled seeded preview route. |
| App language | **Pre-built**: every language ships with a catalog in `i18n/<lang>.json` (about 2,100 strings, numbers as `{0}` templates), so screens appear translated instantly. A string not in the catalog stays hidden until it is translated live (OpenAI agent with a key, otherwise offline NLLB-200), then it is cached. After adding UI text, start the server and run `npm run i18n`. |
| Translation | **Live, offline**: Meta NLLB-200 (quantized, about 900 MB) runs on this computer via transformers.js. A checked phrasebook answers common travel phrases first; the OpenAI agent is used instead when a key is set. Covers EN, FR, AR, Moroccan Darija (Arabic script), ES, DE, IT, PT, NL, JA, ZH. |
| Read-aloud voices | **Live, offline**: Piper with 5 installed voices (English: Lessac ♀, Ryan ♂; French: Siwis ♀, Tom ♂; Arabic/Darija: Kareem ♂). Browser voices are also offered; Edge adds Moroccan Arabic (Jamal ♂, Mouna ♀, online). Choose per language, with speed and volume, in **Settings → Read-aloud voices**. |
| Speech input (mic, captions) | Browser Web Speech API. Works in Chrome and Edge; other browsers fall back to typing or a sample transcript. |
| Hotels, rooms, prices, taxes, guests, shifts | **Demo data**, labeled in the UI |
| Explore: restaurants, menus, shops, activity operators | **Fictional demo businesses** with invented menus and prices, labeled "demo". Sights (Jemaa el-Fna, Majorelle, Bahia…) are real public places. |
| Payment | **Simulated**: no card fields, `DEMO-PAY-…` reference |
| Flights | **Sample data**, generated deterministically. Booking creates a `DEMO-FL-…` reference; no ticket is issued. |
| Taxi fare ranges | **Illustrative model** (meter start + per km, night +50%, airport flat range), labeled as such |
| Photos | Hotlinked from Unsplash and Wikimedia Commons; they illustrate demo properties. Credits and licenses: Settings → Photo credits. |

## Tests

`npm test` covers:

- Search returns both hotels and riads, and natural-language search is grounded in the catalog.
- A booking persists and reduces availability; a retried submit does not book twice; cancellation restores inventory and shows as cancelled on the staff side.
- Two concurrent bookings for the last room: one succeeds and one gets `sold_out`.
- A price change is caught before confirming.
- A guest cannot read another guest's booking.
- An agent request becomes a French staff task, and staff from another property cannot touch it. When staff resolve it, the guest sees the update in English.
- Analytics are manager-only and exclude cancellations.
- Feedback about an open issue links to the existing ticket instead of creating a duplicate.
- Explore lists every category, restaurants have menus, and the place finder only returns real catalog ids that match the filters.

## Project layout

```
server/  server.js (HTTP + routes), db.js (SQLite), seed.js (demo data), catalog.js (search, pricing, booking),
         stay.js (tickets, feedback), agent.js (OpenAI Agents SDK), fallback.js (offline rules), guide.js,
         explore.js (map places, menus, place search), i18n.js (app-language catalogs), offline.js (NLLB, Piper), images.js
public/  index.html, css/app.css, js/ (app, stays, explore, mystay, staff, guide, settings, i18n, demo, ui)
i18n/    cached interface translations per language
test/    app.test.js
docs/    WRITEUP.md, DEMO_SCRIPT.md
```

## Known limitations

- Without an OpenAI key, staff notes, announcements and the Translate tool are translated offline (NLLB-200). New guest issues are still triaged by rules, so staff see the guest's original message plus a French template summary. The first translation after `npm start` waits for the model to load (about 15 s).
- The app language is machine translation. A new screen in a language without a cached catalog takes a few seconds (agent) or up to a minute (offline) the first time.
- Moroccan Darija output is marked beta and is not verified by a native speaker.
- Read-aloud never reads a word with another language's voice: Arabic-script words go to an Arabic voice, and Latin transliterations such as "Afak dir l-compteur" are skipped in favour of the Arabic script. There is no offline Moroccan voice anywhere, so offline Darija is read by Kareem (Arabic, Jordanian accent); for a Moroccan accent use Edge's Jamal or Mouna (online). No offline female Arabic voice exists. Other languages (ES, DE, IT, PT, NL, JA, ZH) use the browser's voices; add them in Windows Settings → Time & language → Speech, or use Edge.
- Camera navigation uses the phone camera and compass where the browser allows it. Heading accuracy varies, and desktop shows an illustrated view.
- Sessions do not expire. This is fine for a demo, not for production.
- Single-process SQLite. This is enough for the demo; production would need a managed database and real auth.
