# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Node 24 server with built-in `node:sqlite` for persistence, OpenAI Agents SDK (`@openai/agents`) on the server, plain HTML/CSS/JS frontend with no build step. Chosen by the user from a recommendation.

## Users

- **International travelers** visiting Marrakech (prototype city): planning, booking a hotel or riad, arriving, and getting help during the stay, often in a language the staff do not share.
- **Hotel and riad staff** handling tasks (cleaning, maintenance, guest service, chauffeur) during a shift, usually on a phone or front-desk laptop, in French.
- **Property managers** watching reservations, issues, feedback, revenue and announcements.
- **Hackathon jury** (Codex AI Hackathon, AI WEEK 2026, Thématique 2 — Hospitalité) watching a 2–3 minute live demo on a projected laptop.

## Product Purpose

Lucid connects one traveler's booking, arrival and in-stay support to the hotel team that serves them. A guest request in any language becomes a categorized, translated staff task, and the status flows back to the guest in their language. Success: a guest request that is actually resolved, visible on both sides.

## Positioning

One app that carries the reservation through to the people who act on it: the same record drives the guest's My Stay and the staff task board, with an OpenAI agent that only acts through app-owned tools (catalog, availability, tickets) and never owns prices or inventory.

## Operating Context

- Two areas: **Guide** (no reservation needed: navigation, flights, anti-scam fares, translation, accessibility) and **Hôtellerie** (search, book, My Stay, staff workspace).
- Live demo runs with a guest tab and a staff tab open side by side.
- Product name is configurable (`APP_NAME`); city, language and currency are configurable for future destinations.

## Capabilities and Constraints

- The app owns prices, inventory, reservations, task state and revenue. The agent calls server tools with validated inputs and ownership checks.
- Without an OpenAI API key the app runs with a clearly labeled fallback (rule-based parsing and phrasebook translation). A ChatGPT Plus subscription does not provide API access; a platform.openai.com API key is required for the live agent.
- Flights, taxi fare ranges, payment and properties are demo data and must be labeled as such. No real tickets, no real payments.

## Evidence on Hand

None. All properties, prices, flights and fares are synthetic demo data and must be labeled illustrative. No testimonials, press or partner claims may be invented.

## Product Principles

1. The reservation is the thread: every guest action links back to it, and staff see the same record.
2. The agent proves itself through outcomes (a real ticket, a real match), never through chat for its own sake.
3. Honest data: demo, sample and estimate are always labeled.
4. Language should never block a request: guests write in theirs, staff read in theirs.
5. Works without AI: search, checkout and manual requests never depend on the model.

## Accessibility & Inclusion

Live captions and image descriptions are product features. Booking and My Stay must be keyboard navigable with visible focus, screen-reader labels and responsive layouts (WCAG 2.2 AA target).
