# Plainsight

**Every requirement quoted. Every gap in plain sight.**

Plainsight turns a vague project request into a clear brief. Paste what the client wrote. Plainsight then shows:

- **Confirmed** requirements, each with the client's own words as a receipt
- **Unclear** points: vague, hedged or approximate wording
- **Missing** decisions, checked against a checklist for the project type
- **Ranked questions** to send before you quote (priority = impact × uncertainty)

When the client replies, paste the reply and Plainsight updates the brief. Then price it, agree it, and catch scope creep when new requests arrive.

Team **HighXSociety** (Divjot Singh, Sanskriti Arya) built it for the TryHackingMe Hackathon 2026 (BuildX × We Code Coders), problem statement *BriefReady*.

**Live:** https://plainsight-bay.vercel.app · **Repo:** https://github.com/Itz-DJ24/plainsight

## Try it in two minutes

0. Fastest: on the home page, type in the **Try it here** box (it checks as you type), or click **See it in 60 seconds**. It runs the sample request and the sample client reply, and opens version 2.
1. Open the app and click **Start a review**.
2. Click **Bakery website**, then **Run review**. You should see 3 answered, 3 unclear and 4 missing out of 10.
3. Open **Questions** and click **Use sample reply**, then **Update brief**. Version 2 shows 10 of 10 answered, with each new quote tagged *from reply*.
4. Back on **Review**, switch **Project type** to *Mobile app*. The same items are scored against the 12 app decisions, with no new request.
5. Start a new review and try the **Hinglish**, **Logo** and **Online store** samples.
6. On **Brief**, see the **Quote helper** (set your own rates), then **Mark brief as agreed** and paste a new client message into the **Scope tracker**, for example *"Can we also add a blog page and online orders? And we need it by 10 December now."*
7. On **Questions**, **Answer link** copies a page your client can fill in and send back on WhatsApp.

Reviews and settings are saved in your browser only. There is no account and no database.

## Features

| Area | What it does |
|---|---|
| Review | Confirmed / Unclear / Missing columns, coverage bar, the client's request with clickable highlights, and a Receipt Check log |
| Why this label? | Each item shows its sentence, the labelling rules that fired, its priority maths and its source (request or reply). You can edit it; an edit counts as *Confirmed by you* and closes its question. |
| Brief | Template brief with Confirmed, *Not in this version*, Unclear and *To be confirmed*. Copy Markdown, download `.md`, or Print / Save as PDF. |
| Questions | Ranked questions you can tick, a ready message to copy (Hinglish when the client wrote in Hinglish or Hindi) and Markdown export |
| **Client answer loop** (new) | Paste the client's reply to create version 2, 3 and so on. The request and replies are checked together. Quotes from the reply are tagged, a clearer later answer settles an earlier Unclear item, "can wait for phase 2" becomes *Confirmed, not in this version*, and a banner shows what changed. |
| **Project-type templates** (new) | Website (10 decisions), Mobile app (12), Logo & branding (9), E-commerce (13), each with its own decision names and questions. The type is detected by code. Switching it re-scores the same checked items in the browser. |
| **Hindi / Hinglish** (new) | Language detection, Hinglish hedge, vague and deadline words (*shayad*, *jaldi*, *agle hafte tak*…), Devanagari digits and `।` sentence ends, Hindi basics, and a Hinglish client message |
| Landing page playground | The home page runs the rules engine in the browser: type or pick a sample and see Confirmed / Unclear / Missing, the decision strip and the top questions update as you type. One click runs the answer loop, switches the project type or loads Hinglish, and **Open full review** carries the result into the app. |
| 60-second demo | One click on the home page runs the request → reply → version 2 journey |
| WhatsApp sharing | Send the client message, the quote or a change request as a ready WhatsApp message |
| Conflict flags | When a reply changes a confirmed date or budget, version 2 shows *old → new*. A single request with two different dates or budgets is flagged too. Unit prices ("₹500 each") are never taken as the budget. |
| Quote helper | Prices only the Confirmed items with your own rates (base, per page, per feature, hosting setup, support per month). Shows terms, *not included*, assumptions for Unclear items, *to confirm* for Missing ones, and budget vs estimate. Copy it or send it on WhatsApp. |
| Scope tracker | Mark the brief as agreed, then paste any new client message. Each requirement is shown as **New** (not in the agreed scope), **Changed** (was X) or **Already in scope**, with a ready change-request message. |
| Client answer link | `/answer#…`: the selected questions travel inside the link. The client types answers and sends them back by WhatsApp or copy, and you paste them into *Client replied?*. Nothing is stored on a server. Hinglish wording for Hinglish clients. |
| History & settings | Past reviews and versions, masking on/off, AI or rules-only |
| Accessibility | Skip link, visible keyboard focus, Esc closes panels, Ctrl/Cmd + Enter submits the request, reply and scope check, and busy states on buttons |
| Reliability | Rate limit (about 20 reviews per 10 minutes per client), input caps (6,000 characters), JSON and schema validation, migration of older saved reviews, AI → fallback → rules-only |

## How it works

```
Paste (you) → Mask → Segment (code) → Extract (AI proposes + rules) → Verify: Receipt Check (code)
            → Label (code) → Template: coverage, gaps, questions (code) → Edit, reply, copy (you)
```

| Guarantee | How the code enforces it |
|---|---|
| **G1** Every item has a receipt | Each proposal's quote must be found in the request (or the reply). An exact match is kept. A near match (≤10% edits) is kept but marked *approximate* and Unclear. Anything else is dropped and logged. The value must be copied from the quote; if it isn't, the quote itself is used. |
| **G2** Vague is never Confirmed | Code-side lexicons in English, Hinglish and Hindi cover vague words and hedges. Each decision also has its own rule: a deadline needs a calendar date, a budget needs an amount, revisions need a number, payments need a named method, and so on. |
| **G3** The brief is a template | The brief, the questions and the client message are filled in by code from checked items. The model never writes them. |

**Ranking:** impact (Scope 3, Time 3, Money 2, Content 2, Platform 1, Style 1) × uncertainty (Missing 2, Unclear 1). Ties are broken by Scope › Time › Money › Content › Platform › Style, then by the template's order.

**Answer loop:** `POST /api/reply` takes the previous version (text, earlier replies, template) and the new reply. The request and all replies are joined and checked again; receipts after `replyFrom` are tagged `reply`. When a decision has both an Unclear and a Confirmed item, the confirmed one wins, and for deadline and budget the latest confirmed one wins.

**Templates:** core decisions 1–10 come from the shared extractor. Template-only decisions 11–20 (platforms, accounts, brand name, colours, files, rights, catalogue, payments, shipping, admin) come from `lib/extras.ts`. Both run on every review, so `applyTemplate(review, type)` is a pure function used by the server and the browser.

**Models:** Gemini (`MODEL_PRIMARY`, default `gemini-3.8-flash`) is used first. If it fails, Claude (`ANTHROPIC_API_KEY`, `MODEL_CLAUDE`, default `claude-haiku-5-5`, structured output through a forced tool call) is tried next, then Groq (`MODEL_FALLBACK`, default `openai/gpt-oss-120b`). Only the keys you set are used. A busy Gemini gets one quick retry. When the AI is skipped, the review says why in plain words (for example "Gemini busy or out of free quota"). If both fail, or no key is set, Plainsight runs **rules-only**: a deterministic extractor still produces a full review, and every Missing item is labelled *not checked by AI*.

**Privacy:** by default, emails, phone numbers and self-introduced names are masked before the request (or reply) is sent anywhere.

## Stack and code map

Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS 4 · Zod · Vitest · `localStorage` · Vercel.

```
app/api/review/route.ts  POST: request → review (template optional) · GET: health
app/api/reply/route.ts   POST: previous version + client reply → next version
lib/text.ts              segmentation (incl. ।), normalisation, Receipt Check, masking, language detection
lib/rules.ts             core extractor + English/Hinglish/Hindi lexicons
lib/extras.ts            template-only decisions 11–20
lib/templates.ts         the four templates and detection
lib/engine.ts            labelling, merge rules, applyTemplate (coverage, gaps, questions), ranking
lib/ai.ts                Gemini → Groq proposal calls (JSON mode, Zod-validated)
lib/pipeline.ts          review() and reply()
lib/compose.ts           brief Markdown, client message (English / Hinglish)
lib/quote.ts             quote helper (priced lines, terms, budget check)
lib/scope.ts             scope tracker comparison, client answer link encode/decode
lib/store.ts             browser storage + migration
app/answer/               client-facing answer page
components/Landing.tsx   home page with the in-browser playground
lib/samples.ts           sample requests and the sample client reply
components/              app shell, steps, template bar, version banner, reply panel, Why panel, quote/scope/share (Extras.tsx)
tests/                   48 tests
```

## Run locally

```bash
git clone https://github.com/Itz-DJ24/plainsight && cd plainsight
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY / GROQ_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # 48 tests
npm run lint                 # type check
npm run build && npm start   # production build
```

Without keys the app runs fully in rules-only mode. `AI_TIMEOUT_MS` (default 12000) caps how long a review waits for the model before finishing rules-only.

## Testing

`npm test` runs 48 Vitest tests:

- **Engine and guarantees:** the bakery numbers (3/3/4, question scores), G1 and G2, approximate matches, dropped AI quotes, masking, AI fallback with a mocked `fetch` (Gemini → Claude → Groq → rules, with plain-language reasons)
- **Variety:** app, e-commerce, logo, deadline vs support durations, hosting owner
- **Round 3:** the answer loop (10/10 with reply receipts, *not in this version*, version 3, vague replies stay Unclear), templates (detection, logo/e-commerce rules, pure switching), Hinglish/Hindi (detection, same coverage as English, Devanagari digits)
- **Robustness:** noisy, emoji-only, very long and HTML input
- **Next-level features:** conflict flags (changed date and budget, unit price is not a budget), quote helper (money and duration parsing, only Confirmed items priced, excluded items not priced, budget difference), scope tracker (new, changed and covered rows), client answer link (round trip, answers become a reply that confirms decisions, broken links rejected)

The app was also tested end to end in a browser at 1440 px and 390 px (demo → version 2 → brief → quote → agree → scope check; questions → answer link → client page → answers; template switch; Hinglish). There were no console errors.

## Roadmap

1. Run the 20-request accuracy evaluation (targets: ≥85% decision accuracy, ≥95% support precision, 0 unquoted items).
2. Gmail and WhatsApp Web extension: review a request where it arrives, without copy-paste.
3. Optional sync, so answer links return answers automatically and briefs can be shared read-only (needs storage and consent).
4. More templates (web + app bundles, marketing, video), a template editor, and opt-in learning from user edits.
5. Full Devanagari coverage; Marathi, Tamil and Bengali in both script and Roman letters.

## AI disclosure

The product calls an AI model to propose items, and code checks every proposal. AI tools (Claude) also helped write this codebase; the team reviewed and tested it.
