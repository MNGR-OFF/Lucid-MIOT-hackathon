# Lucid: one thread from booking to a resolved guest request

*Codex AI Hackathon, AI WEEK 2026, Thématique 2 — Hospitalité. A universal platform; pilot city: Marrakech.*

**Lucid works for any city.** A city is a data pack: hotels and riads, places with menus, taxi fare rules, local phrases, currency and language. The code has no Marrakech logic; this prototype loads the Marrakech pack because a real pilot needs real streets, prices and dialect (Darija). Fes, Casablanca, Chefchaouen and Paris are shown as the next packs.

## Problem

A traveler coordinates accommodation, arrival and in-stay help across separate services: a booking site, a taxi negotiated on the street, a phone call to reception. During the stay, language is the wall. A guest who cannot explain that the AC is broken, and a staff member who cannot report back, turn a five-minute fix into a bad review. Hotel teams also receive requests through scattered channels with no shared status.

## Solution

Lucid is one web app in which **the reservation is the thread**:

1. **Discover and book.** Search hotels and riads, or ask in plain language. Every price, tax and night of inventory is computed by the server, and checkout reserves the room atomically.
2. **My Stay** unlocks with the booking. The guest reports issues by text or voice in their own language, requests cleaning or a chauffeur, asks the concierge, leaves feedback, and sees announcements and today's activities.
3. **The staff workspace** receives each request as a categorized, prioritized task **in French**, with a suggested next action. When staff update the status and add a note, the guest sees it **in their language**.
4. **Explore** puts the city on one interactive map: restaurants with their menus and prices, shops, activities, sights and stays. The traveler asks in their own words ("vegetarian dinner in the Medina under 100 MAD") and the agent lights up the matches.
5. **Settings** switch the whole app into 11 languages (Arabic and Darija right-to-left) and choose the read-aloud voice per language. Every language ships with a ready-made catalog, so screens appear translated instantly instead of flashing English first.
6. **Guide** covers what happens outside the hotel: walking navigation with a camera mode, flights, an anti-scam taxi fare check, translation, live captions and image descriptions.

## How the prototype works

- **Stack.** Node 24 with built-in SQLite (`node:sqlite`) and a plain HTML/CSS/JS front end, with no build step. A single process makes the live demo reliable.
- **Integrity.** Booking runs in one `BEGIN IMMEDIATE` transaction that decrements each night only if `booked < total`. Two concurrent requests for the last room produce one booking and one `sold_out`. An idempotency key per checkout makes retries and double clicks safe. The server rechecks the price, and the saved reservation keeps the price and terms that applied. Cancellation inside the policy window restores inventory.
- **Access.** Guest tokens are bound to one reservation, and every My Stay call (and every agent tool) reads the reservation from that token, never from the model. Staff tokens are bound to a property, so another property's staff get a 404.
- **Same record, two views.** Guest and staff screens read the same `tickets` and `reservations` rows and poll every 4 seconds. Analytics come from persisted bookings and shifts, excluding cancellations.

## What the OpenAI agent contributes

Built on the **OpenAI Agents SDK** (`@openai/agents`, Responses API). There are three agents with tools and structured outputs:

| Workflow | Tools the agent calls | Visible outcome |
|---|---|---|
| **Property discovery** | `search_catalog` (validated Zod schema: dates, guests, budget, type, amenities, stars, area), `get_property_facts` | Ranked matches whose *Why it matches* cites returned prices and amenities. The server drops any match that did not come from the tool result. |
| **City explorer** | `search_places` (categories, keywords, area, budget, open now, diet), `get_menu` | Matches highlighted on the map with a reason citing dishes, prices and hours. Only ids returned by the tool are kept. |
| **In-stay service** | `get_stay_context` (the guest's own reservation and property facts, read from the authenticated session), `create_service_ticket` | A ticket `TCK-…` with a category, priority, team, French summary, suggested action and a guest-language summary. If a detail is missing, the agent asks one focused question first. |

The same SDK powers the concierge, a personal assistant (calls `get_stay_context` for hotel facts and `search_places` / `get_menu` for the city, otherwise answers from general Marrakech knowledge, and sends sensitive or staff-only matters to reception), feedback analysis (sentiment, a French summary, a proposed resolution routed to a team, linked to an open ticket instead of a duplicate), staff-note translation, the app-language catalogs (batch interface translation, cached per language) and photo descriptions for blind travelers.

**Guardrails.** Tool inputs are validated twice, by Zod in the SDK and again by the server. Prices, inventory, task state and revenue are never written by the model. If the agent is unavailable, search, checkout and manual requests keep working through a labeled rule-based fallback, and the UI says "AI offline". Staff can audit every tool call in **Journal IA**.

**Speed.** Agents run without extended reasoning (tools still ground every answer), identical questions are answered from a short-lived cache, and interface translation is pre-built per language. Measured on 12 requests per feature, 6 at a time: concierge 4.7 s → 1.9 s, issue report 9.7 s → 5.8 s, translation 2.8 s → 1.7 s, and a repeated question in about 0.02 s.

## Impact

- **For guests:** one place from booking to "it's fixed", in their own language.
- **For staff:** requests arrive triaged, translated and routed, with a next action, and nothing gets lost between channels.
- **For managers:** live reservations, issues, feedback and month-to-date revenue in one view.

## Presentation outline (5 slides)

1. **The broken thread.** Booking, taxi, front desk, language barrier.
2. **Lucid.** A universal platform; one reservation drives My Stay and the staff board. Marrakech is the pilot city pack.
3. **Live demo.** Search → book → AC broken → French task → resolved in English (see the demo script).
4. **The agent is tool-driven.** A tool-call diagram: search_catalog / create_service_ticket, with server validation and ownership checks.
5. **What's real.** Persisted inventory, tests, a labeled fallback; next steps (real PMS and payment integrations, smart glasses).

## Honesty notes

Properties, prices, guests, flights, taxi ranges and the Explore restaurants, menus, shops and activity operators are demo or illustrative data (the sights are real public places), and they are labeled in the app. Payment is simulated and no flight ticket is issued. A fare above the range is "worth questioning", never proof of fraud.
