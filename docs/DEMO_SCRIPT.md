# Live demo script (about 2½ minutes)

## Before the jury arrives (5 minutes)

1. Run `start-lucid.bat reset` (or `npm run reset`, then `npm start`). Confirm that **Settings → AI assistant** shows **AI agent live**, or know that you are presenting the fallback.
2. On `/#/demo`, click **Run an end-to-end agent check**.
3. **Tab A (guest):** open `http://localhost:3000/#/` in a fresh tab just before you start, and leave the **welcome screen** (logo, "Welcome", "Click to continue") on the projector as your opening slide. It shows once per browser session; a new tab or window shows it again.
4. **Tab B (staff):** `http://localhost:3000/#/staff`, then click the demo account *Youssef El Amrani* (password `demo1234`). Leave it on **Tâches**. The staff tab skips the welcome screen.
5. Put the tabs side by side, or be ready to switch between them. Zoom the browser to about 110% for the projector.

The default search dates are one week from today, for two nights. Hôtel Amandier's Classic Double stays under 900 MAD a night for two on any dates, so the showcase match always works.

## Walkthrough

**0:00 — The problem (15 s).** Start on the welcome screen.
"A traveler books on one site, finds dinner on another, gets a taxi on the street, and when the AC breaks they have to explain it in another language at the front desk. Lucid connects all of it, in any city. Today you are seeing our pilot city, Marrakech." Click to continue: the screen closes into the logo and reveals **Stays**, with the line *Book your stay. Get help during it. In your language.* That line is the whole pitch. Point at the greyed-out next cities in the Destination picker.

**0:15 — Search (30 s). Tab A.**
- Point out that the results mix **5 hotels and 5 riads**, from a 360 MAD budget room to a 5★ resort villa, with real prices in MAD. Each card lists its room types and how many activities it offers.
- Type into *Or ask*: **"Find a hotel in Marrakech under 900 MAD per night for two people, with breakfast and a restaurant"**.
- Show the **Stay finder** card: what the agent understood and *Why it matches* on Hôtel Amandier, which cites the price, breakfast and restaurant from the data (the agent got them from its `search_catalog` tool call).

**0:45 — Book (35 s).**
- Click **View stay**, select **Classic Double**, and point at the price breakdown (nights, VAT 10%, city tax) and the cancellation terms.
- Click **Continue to checkout**. Enter a name and email, keep *Demo payment (simulated)*, and click **Confirm booking**.
- Show the confirmation reference, `LUC-…`.
- **Tab B → Réservations:** the same reference is at the top, highlighted, *Confirmée*.

**1:20 — The stay (45 s). Tab A → Open My Stay.**
- My Stay has two tabs: **Your requests** (open) and **Hotel announcements** (the count badge). Optionally click it to show *Elevator B temporarily out of service*, then come back.
- In *Report an issue*, type **"The AC in my room isn't working, it's blowing warm air."** and click **Send**.
- The agent replies with the ticket reference `TCK-…`. Behind it, the agent called `get_stay_context` → `create_service_ticket`; staff can see every tool call in **Journal IA**.
- **Tab B → Tâches:** a toast and a yellow-ringed card read *Climatisation en panne*, with a French summary, *Priorité haute*, a suggested action, and the guest's original English message.
- Type the note **"La climatisation a été réparée."** and click **Résoudre**.

**2:05 — The loop closes (15 s). Tab A.**
- Within about 4 seconds the request's status line turns green: *Resolved*, with the note **"The air conditioning has been repaired"** in English.

**2:20 — If time allows (40 s).**
- **Explore:** click the sample *Vegetarian dinner in the Medina under 100 MAD*. The agent calls `search_places`, the matches light up on the map, and the first restaurant opens with its menu and prices. Click **Read aloud**.
- **Settings → App language → Français → Apply.** The whole app switches to French (Arabic switches to right-to-left).
- **Guide → Taxi fares → Try: airport → Jemaa el-Fna, 300 MAD at night.** It shows the illustrative range (100–200 MAD) and the comparison: 50% above. It does not say "scam": the advice is to ask for the meter.

## Questions after the walkthrough (where to click)

| Question | Where |
|---|---|
| Cleaning / chauffeur | My Stay → *Cleaning* or *Chauffeur* tab. Shows up on Tâches. |
| Concierge | My Stay → *Concierge*: "What time is breakfast?", "Romantic dinner tonight?" (it searches the city map and menus). A sensitive question like "What is my safe code?" is sent to reception. |
| Feedback → issue | My Stay → *Feedback* "The shower water is cold". Staff: *Avis clients* and *Tâches*. |
| Analytics | Log in as **Salma** (manager) → *Indicateurs* |
| Announcements | Salma → *Annonces*: edit or publish. Guests see it in My Stay. |
| What the agent did | Staff → *Journal IA* |
| Cancellation | My Stay → *Booking* → *Cancel booking*. Staff sees *Annulée*; the room is available again. |
| Sold out | Open checkout for the Riad's **Rooftop Suite** (1 unit) in two tabs with the same dates and confirm both. The second shows *Sold out* with alternatives, and the property page then marks the room unavailable. |
| Privacy | Guests only see their own booking (`npm test` covers this) |
| Navigation, flights, translation, accessibility | Guide tabs. Each is labeled when it shows a preview or sample data. |

## If something fails live

- **No internet or no OpenAI:** everything still works in labeled fallback mode. Say: "The agent is offline, so the app falls back to rules. Same tools, same records."
- **Map tiles don't load:** the directions list and the camera view still work.
- **A mess on screen:** use `/#/demo` → *Restore showcase data*, then sign in again.
