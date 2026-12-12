# Plainsight

**Every requirement quoted. Every gap in plain sight.**

Plainsight turns a vague project request into a clear brief. Paste what the client wrote. Plainsight then shows:

- **Confirmed** requirements, each with the client's own words as a receipt
- **Unclear** points: vague, hedged or approximate wording
- **Missing** decisions, checked against a 10-point checklist
- **Ranked questions** to send before you quote (priority = impact × uncertainty)

Team **HighXSociety** (Divjot Singh, Sanskriti Arya) built it for the TryHackingMe Hackathon 2026 (BuildX × We Code Coders), problem statement *BriefReady*.

## Try it

1. Open the app and click **Start a review**.
2. Click **Bakery website** to load the sample, or paste your own request, then click **Run review**.
3. Work through the four steps: **Review** → **Brief** (click any row for *Why this label?*, or to edit it) → **Questions** (tick what to ask, then **Copy message**).

Past reviews and settings are saved in your browser only. There is no account and no database.

## How it works

```
Paste (you) → Segment (code) → Extract (AI proposes + rules) → Verify: Receipt Check (code)
            → Label (code) → Compose & rank (code) → Edit & copy (you)
```

| Guarantee | How the code enforces it |
|---|---|
| **G1** Every item has a receipt | Each proposal's quote must be found in the request. An exact match is kept. A near match (≤10% edits) is kept but marked *approximate* and Unclear. Anything else is dropped and logged. The value must be copied from the quote; if it isn't, the quote itself is used. |
| **G2** Vague is never Confirmed | Code-side lexicons cover vague words (modern, quickly, flexible…) and hedges (maybe, later…). Each decision also has its own rule: a deadline needs a calendar date, a budget needs an amount, revisions need a number. |
| **G3** The brief is a template | The brief, the questions and the client message are filled in by code from checked items. The model never writes them. |

**The 10 decisions:** deliverable, pages, features, content & assets, design, deadline, budget, hosting & domain, done & revisions, support.

**Ranking:** impact (Scope 3, Time 3, Money 2, Content 2, Platform 1, Style 1) × uncertainty (Missing 2, Unclear 1). Ties are broken by Scope › Time › Money › Content › Platform › Style, then by checklist order.

**Models:** Gemini (`MODEL_PRIMARY`, default `gemini-3.8-flash`) is used first. If it fails, Groq (`MODEL_FALLBACK`, default `openai/gpt-oss-120b`) is used. If both fail, or no key is set, Plainsight runs **rules-only**: a deterministic extractor still produces a full review, and every Missing item is labelled *not checked by AI*.

**Privacy:** by default, emails, phone numbers and self-introduced names are masked before the request is sent anywhere.

## Stack

Next.js 15 (App Router) + TypeScript + Tailwind CSS 4 · one API route, `POST /api/review` · Zod validation · TypeScript rule engine · `localStorage` · Vitest · Vercel.

```
lib/text.ts       segmentation, normalisation, Receipt Check (exact + Sellers approximate match), masking
lib/rules.ts      deterministic extractor + vague/hedge/date/money lexicons
lib/engine.ts     labelling, coverage, gaps, question templates, ranking
lib/ai.ts         Gemini → Groq proposal calls (JSON mode, Zod-validated)
lib/pipeline.ts   mask → rules + AI → engine
lib/compose.ts    brief Markdown, client message
components/       app shell, steps, "Why this label?" panel
tests/            25 tests: the deck's numbers, guarantees, Receipt Check, AI fallback
```

## Run locally

```bash
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY / GROQ_API_KEY
npm run dev                  # http://localhost:3000
npm test
```

## Deploy (Vercel)

Import this repo into Vercel and add the environment variables from `.env.example`. You only need `GEMINI_API_KEY`; leave the keys out to run rules-only.

## Coming in Round 3

1. **Client answer loop:** paste the client's reply, and answered questions turn their items Confirmed.
2. **Project-type templates:** checklists tuned for websites, apps, logos and e-commerce.
3. **Hindi / Hinglish requests:** lexicons and receipts for mixed-language messages.

## AI disclosure

The product calls an AI model to propose items, and code checks every proposal. AI tools (Claude) also helped write this codebase; the team reviewed and tested it.
