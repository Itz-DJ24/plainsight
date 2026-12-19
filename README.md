# Plainsight

**Every requirement quoted. Every gap in plain sight.**

Plainsight turns a vague project request into a clear brief. Paste what the client wrote. Plainsight then shows:

- **Confirmed** requirements, each with the client's own words as a receipt
- **Unclear** points: vague, hedged or approximate wording
- **Missing** decisions, checked against a checklist for the project type
- **Ranked questions** to send before you quote (priority = impact × uncertainty)

When the client replies, paste the reply and Plainsight updates the brief.

Team **HighXSociety** (Divjot Singh, Sanskriti Arya) built it for the TryHackingMe Hackathon 2026 (BuildX × We Code Coders), problem statement *BriefReady*.

**Live:** https://plainsight-bay.vercel.app · **Repo:** https://github.com/Itz-DJ24/plainsight

## Try it in two minutes

1. Open the app and click **Start a review**.
2. Click **Bakery website**, then **Run review**. You should see 3 answered, 3 unclear and 4 missing out of 10.
3. Open **Questions** and click **Use sample reply**, then **Update brief**. Version 2 shows 10 of 10 answered, with each new quote tagged *from reply*.
4. Back on **Review**, switch **Project type** to *Mobile app*. The same items are scored against the 12 app decisions, with no new request.
5. Start a new review and try the **Hinglish**, **Logo** and **Online store** samples.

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
| History & settings | Past reviews and versions, masking on/off, AI or rules-only |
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

**Models:** Gemini (`MODEL_PRIMARY`, default `gemini-3.8-flash`) is used first. If it fails, Groq (`MODEL_FALLBACK`, default `openai/gpt-oss-120b`) is used. If both fail, or no key is set, Plainsight runs **rules-only**: a deterministic extractor still produces a full review, and every Missing item is labelled *not checked by AI*.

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
lib/store.ts             browser storage + migration
components/              app shell, steps, template bar, version banner, reply panel, Why panel
tests/                   37 tests
```

## Run locally

```bash
git clone https://github.com/Itz-DJ24/plainsight && cd plainsight
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY / GROQ_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # 37 tests
npm run lint                 # type check
npm run build && npm start   # production build
```

Without keys the app runs fully in rules-only mode.

## Testing

`npm test` runs 37 Vitest tests:

- **Engine and guarantees:** the bakery numbers (3/3/4, question scores), G1 and G2, approximate matches, dropped AI quotes, masking, AI fallback with a mocked `fetch`
- **Variety:** app, e-commerce, logo, deadline vs support durations, hosting owner
- **Round 3:** the answer loop (10/10 with reply receipts, *not in this version*, version 3, vague replies stay Unclear), templates (detection, logo/e-commerce rules, pure switching), Hinglish/Hindi (detection, same coverage as English, Devanagari digits)
- **Robustness:** noisy, emoji-only, very long and HTML input

The app was also tested end to end in a browser at 1440 px and 390 px (paste → review → reply → version 2 → template switch → brief → Hinglish). There were no console errors.

## Roadmap

1. Teach the rules from corrections: when a user edits an item, log the pattern (opt-in) to improve the lexicons.
2. More templates (mobile + web bundles, marketing campaigns, video) and template editing.
3. Shareable read-only brief links and a client-facing answer form.
4. Accounts and team workspaces with a database (only if users ask for them).
5. More Indian languages: Marathi, Tamil and Bengali lexicons, in both script and Roman letters.

## AI disclosure

The product calls an AI model to propose items, and code checks every proposal. AI tools (Claude) also helped write this codebase; the team reviewed and tested it.
