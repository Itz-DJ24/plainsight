// The rule engine: Receipt Check → Label → Coverage → Questions. Code decides; the AI only proposes.
import type {
  Conflict, Coverage, DecisionId, DroppedProposal, Gap, Item, Lang, Mode, Proposal, Question, Receipt, Review, Status, TemplateId,
} from "./types";
import { CATEGORY_ORDER, IMPACT, UNCERTAINTY } from "./checklist";
import { capitalise, isCopiedFrom, normalise, receiptCheck, segment, wordCount } from "./text";
import { CALENDAR_DATE, CONTENT_NOUN, DURATION, HEDGE as HEDGE_WORD, MONEY, MONEY_HI, NUMBER, REFERENCE, vagueWord } from "./rules";

const DURATION_HI = /(\d+|एक|दो|तीन|छह)\s+(महीने|महीना|साल|हफ्ते|दिन)/u;
const NUMBER_HI = /(\d+|दो|तीन|चार|पाँच|पांच)/u;
import { TEMPLATES, detectTemplate, templateDecision } from "./templates";

/** Decisive "not now" wording: the item is settled as out of this version. */
export const EXCLUDE = /\b(can wait|(?:for|in) (?:phase 2|the next phase|a later phase|v2)|not (?:needed|required) (?:now|yet|for now)|not in (?:this|the first) version|skip (?:it|this|that) for now|abhi (?:nahi chahiye|zaroorat nahi))\b/i;

let counter = 0;
const uid = (p: string) => `${p}${(++counter).toString(36)}`;

/** Decide a label for one checked proposal. Returns status + plain-language reasons. */
export function label(p: Proposal, r: Receipt): { status: "confirmed" | "unclear"; reasons: string[]; excluded?: boolean } {
  const reasons: string[] = [];
  if (EXCLUDE.test(r.quote) && r.match === "exact") {
    return { status: "confirmed", reasons: ["Confirmed — not in this version. The client said it can wait."], excluded: true };
  }
  let unclear = false;
  const flag = (why: string) => {
    unclear = true;
    reasons.push(why);
  };
  if (r.match === "approximate") flag("Near match only (within 10% of the wording), so it is marked approximate.");
  const hedge = HEDGE_WORD.exec(r.quote);
  if (p.hedged || hedge) flag(`Hedged wording${hedge ? ` (“${hedge[1] ?? hedge[0]}”)` : ""}: it is neither in nor out.`);
  if (p.why) flag(p.why);
  const v = vagueWord(p.value) ?? (p.decision && [5, 6, 7].includes(p.decision) ? vagueWord(r.quote) : null);
  if (v) flag(`Vague word “${v}”: a vague phrase is never Confirmed (G2).`);
  switch (p.decision) {
    case 5:
      if (!REFERENCE.test(r.quote)) flag("Style words with no example, colour or reference site.");
      break;
    case 6:
      if (!CALENDAR_DATE.test(r.quote)) flag("No calendar date.");
      break;
    case 7:
      if (!MONEY.test(r.quote) && !MONEY_HI.test(r.quote)) flag("No amount or range.");
      break;
    case 8:
      if (p.hedged || !/\b(we|i|you)\b/i.test(r.quote)) flag("Mentioned, but who buys and runs it is not clear.");
      break;
    case 9:
      if (!NUMBER.test(r.quote) && !NUMBER_HI.test(r.quote)) flag("No number of revisions or sign-off rule.");
      break;
    case 10:
      if (!DURATION.test(r.quote) && !DURATION_HI.test(r.quote)) flag("No support period.");
      break;
  }
  if (!unclear) reasons.push(r.match === "exact" ? "Exact match in the request, with no vague or hedged words." : "Matched in the request.");
  return { status: unclear ? "unclear" : "confirmed", reasons: [...new Set(reasons)] };
}

function key(s: string): string {
  return normalise(s).norm.replace(/\b(a|an|the|our|page|pages|screen)\b/g, "").replace(/\s+/g, " ").trim();
}

export interface EngineInput {
  text: string;
  proposals: Proposal[];
  mode: Mode;
  model: string | null;
  masked: boolean;
  maskedCount: number;
  notes?: string[];
  template?: TemplateId; // force a template; otherwise detected
  lang?: Lang;
  replyFrom?: number;
  version?: number;
  parentId?: string;
  replies?: string[];
}

export function runEngine(input: EngineInput): Review {
  const { text, proposals, mode } = input;
  const sents = segment(text);
  const items: Item[] = [];
  const dropped: DroppedProposal[] = [];

  for (const p of proposals) {
    const r = receiptCheck(text, p.quote, sents);
    if (r && input.replyFrom !== undefined) r.from = r.start >= input.replyFrom ? "reply" : "request";
    if (!r) {
      dropped.push({ label: p.label, value: p.value, quote: p.quote, reason: "Quote not found in the request." });
      continue;
    }
    let value = p.value.trim();
    const reasonsExtra: string[] = [];
    if (!isCopiedFrom(value, r.quote)) {
      value = r.quote;
      reasonsExtra.push("The proposed value was not in the quote, so the quote itself is used (G1).");
    }
    const { status, reasons, excluded } = label({ ...p, value }, r);
    const k = key(value);
    const dup = items.find((i) => i.decision === p.decision && (key(i.value) === k || key(i.value).includes(k) || k.includes(key(i.value))) && (p.decision !== null || i.label === p.label));
    if (dup) {
      if (!dup.receipts.some((x) => x.start === r.start)) dup.receipts.push(r);
      // A later, clearer answer (e.g. the client's reply) settles an Unclear item.
      if (status === "confirmed" && dup.status === "unclear") {
        dup.status = "confirmed";
        dup.reasons = [...reasons, ...reasonsExtra];
        dup.excluded = excluded;
        if (excluded) dup.value = value;
      }
      continue;
    }
    items.push({
      id: uid("i"),
      decision: p.decision,
      label: p.label,
      value,
      status,
      receipts: [r],
      reasons: [...reasons, ...reasonsExtra],
      source: p.source,
      ...(excluded ? { excluded: true } : {}),
    });
  }

  // Merge vague design words into one item ("modern, simple").
  const design = items.filter((i) => i.decision === 5 && i.status === "unclear");
  if (design.length > 1) {
    const [first, ...rest] = design;
    first.value = design.map((d) => d.value).join(", ");
    first.receipts = design.flatMap((d) => d.receipts).sort((a, b) => a.start - b.start);
    first.reasons = [...new Set(design.flatMap((d) => d.reasons))];
    for (const d of rest) items.splice(items.indexOf(d), 1);
  }
  // Single-valued decisions keep one item: the latest confirmed one. A different earlier confirmed value is a conflict.
  const conflicts: Conflict[] = [];
  // Revisions and concepts share decision 9 but are different answers; each kind is single-valued.
  const kindOf = (i: Item) => (i.decision === 9 && /concept/i.test(i.value + " " + (i.receipts[0]?.quote ?? "")) ? "concepts" : "");
  const groups: { d: DecisionId; kind: string }[] = [
    { d: 6, kind: "" }, { d: 7, kind: "" }, { d: 9, kind: "" }, { d: 9, kind: "concepts" }, { d: 10, kind: "" },
  ];
  for (const { d, kind } of groups) {
    const its = items.filter((i) => i.decision === d && kindOf(i) === kind);
    if (its.length > 1) {
      const conf = its.filter((i) => i.status === "confirmed").sort((a, b) => (a.receipts[0]?.start ?? 0) - (b.receipts[0]?.start ?? 0));
      const keep = conf.length ? conf[conf.length - 1] : its[its.length - 1];
      for (const old of conf) {
        if (old === keep || key(old.value) === key(keep.value)) continue;
        conflicts.push({ decision: d, label: keep.label, before: old.value, after: keep.value, beforeQuote: old.receipts[0]?.quote ?? old.value, afterQuote: keep.receipts[0]?.quote ?? keep.value });
        keep.reasons = [...keep.reasons, `Changed: earlier the client said “${old.receipts[0]?.quote ?? old.value}”. The latest answer is used — check with the client if unsure.`];
      }
      for (const i of its) if (i !== keep) items.splice(items.indexOf(i), 1);
    }
  }
  items.sort((a, b) => (a.receipts[0]?.start ?? 0) - (b.receipts[0]?.start ?? 0));

  const client = items.find((i) => i.decision === null && i.label === "Client");
  const deliverable = items.find((i) => i.decision === 1);
  const title = client
    ? `${capitalise(deliverable?.value.toLowerCase() ?? "project")} for ${client.value}`
    : text.trim().split(/\s+/).slice(0, 6).join(" ").replace(/[.,;:!?]+$/, "") + (wordCount(text) > 6 ? "…" : "");
  const auto = detectTemplate(input.replyFrom !== undefined ? text.slice(0, input.replyFrom) : text, items);

  const base: Review = {
    id: uid("r") + Date.now().toString(36),
    createdAt: new Date().toISOString(),
    title: title.length > 60 ? title.slice(0, 57) + "…" : title,
    text,
    masked: input.masked,
    maskedCount: input.maskedCount,
    wordCount: wordCount(text),
    sentences: sents.map((s) => s.text),
    mode,
    model: input.model,
    items,
    allItems: items,
    gaps: [],
    questions: [],
    coverage: { answered: 0, unclear: 0, missing: 0, byDecision: {} },
    dropped,
    proposedByAi: proposals.filter((p) => p.source === "ai").length,
    notes: input.notes ?? [],
    template: input.template ?? auto,
    templateAuto: auto,
    lang: input.lang ?? "en",
    version: input.version ?? 1,
    ...(input.parentId ? { parentId: input.parentId } : {}),
    ...(input.replyFrom !== undefined ? { replyFrom: input.replyFrom } : {}),
    ...(input.replies ? { replies: input.replies } : {}),
    ...(conflicts.length ? { conflicts } : {}),
  };
  return applyTemplate(base, base.template);
}

/**
 * Pure: coverage, gaps and questions for one template, from items already checked.
 * Runs in the browser too, so switching template needs no network call.
 */
export function applyTemplate(r: Review, t: TemplateId): Review {
  const tpl = TEMPLATES[t] ?? TEMPLATES.website;
  const ids = new Set(tpl.decisions.map((d) => d.id));
  const all = r.allItems ?? r.items;
  const items = all.filter((i) => i.decision === null || ids.has(i.decision));

  const byDecision: Record<number, Status> = {};
  for (const d of tpl.decisions) {
    let its = items.filter((i) => i.decision === d.id);
    if (d.id === 4) its = its.filter((i) => CONTENT_NOUN.test(i.edited?.value ?? i.value) || i.edited);
    byDecision[d.id] = its.some((i) => i.status === "confirmed" || i.edited) ? "confirmed" : its.length ? "unclear" : "missing";
  }
  const coverage: Coverage = {
    answered: Object.values(byDecision).filter((s) => s === "confirmed").length,
    unclear: Object.values(byDecision).filter((s) => s === "unclear").length,
    missing: Object.values(byDecision).filter((s) => s === "missing").length,
    byDecision,
  };

  const hasMenu = items.some((i) => i.decision === 2 && /menu/i.test(i.value));
  const hasLogo = items.some((i) => i.decision === 4 && /logo/i.test(i.value));
  const gaps: Gap[] = tpl.decisions.filter((d) => byDecision[d.id] === "missing").map((d) => ({
    id: `g${t}${d.id}`,
    decision: d.id,
    label: d.gap ?? (d.id <= 10 ? gapLabel(d.id, hasMenu) : d.name),
    note: d.note ?? (d.id <= 10 ? gapNote(d.id, hasLogo) : ""),
    checkedBy: r.mode,
  }));

  const isApp = t === "app" || (items.some((i) => i.decision === 1 && /\bapp\b/i.test(i.value)) && !items.some((i) => i.decision === 1 && /site|page/i.test(i.value)));
  const questions = buildQuestions(items, gaps, { hasMenu, isApp, template: t, byDecision });
  return { ...r, template: t, allItems: all, items, coverage, gaps, questions };
}

/** Number of decisions in the review's template. */
export function decisionCount(r: Review): number {
  return (TEMPLATES[r.template] ?? TEMPLATES.website).decisions.length;
}

function gapLabel(d: DecisionId, hasMenu: boolean): string {
  switch (d) {
    case 1: return "What is being built";
    case 2: return "Pages / screens";
    case 3: return "Core features";
    case 4: return hasMenu ? "Menu text, prices & photos" : "Text & photos for each page";
    case 5: return "Design direction";
    case 6: return "Deadline";
    case 7: return "Budget";
    case 8: return "Hosting & domain";
    case 9: return "Definition of done & revisions";
    case 10: return "Support after launch";
    default: return "Decision";
  }
}

function gapNote(d: DecisionId, hasLogo: boolean): string {
  switch (d) {
    case 1: return "Website, app, or something else?";
    case 2: return "How many, and which ones?";
    case 3: return "What must the first version do?";
    case 4: return hasLogo ? "Logo is covered; the page content isn't." : "Who writes the text and supplies photos?";
    case 5: return "No style, colours or reference sites.";
    case 6: return "No date at all.";
    case 7: return "No amount or range.";
    case 8: return "Who buys and runs them?";
    case 9: return "Decides when the job ends.";
    case 10: return "Fixes and updates after go-live.";
    default: return "";
  }
}

function missingQuestion(d: DecisionId, ctx: { hasMenu: boolean; isApp?: boolean }): string {
  switch (d) {
    case 1: return "What exactly should be built — a website, an app, or something else?";
    case 2: return ctx.isApp ? "Which screens does the app need?" : "How many pages do you need, and which ones?";
    case 3: return "Which features must the first version have?";
    case 4: return ctx.hasMenu ? "Who will provide the menu text, prices and photos?" : "Who will provide the text and photos for each page?";
    case 5: return "Do you have a style in mind? 2–3 websites whose look you like would help.";
    case 6: return "When do you need this live? An exact date helps.";
    case 7: return "What budget range do you have in mind?";
    case 8: return "Do you already have hosting and a domain name?";
    case 9: return "What counts as “done” for you, and how many rounds of changes are included?";
    case 10: return "Will you need support after launch, and for how long?";
    default: return "Could you tell us more about this?";
  }
}

function unclearQuestion(i: Item): string {
  const q = i.receipts[0]?.quote ?? i.value;
  switch (i.decision) {
    case 1: return `You mentioned “${q}” — what exactly should the final product be?`;
    case 2: return `You mentioned “${q}” — which pages exactly, and how many?`;
    case 3: return `Do you want ${i.value.toLowerCase()} in this first version, or later?`;
    case 4: return `Who will provide the ${i.value.toLowerCase()}, and by when?`;
    case 5: return "Could you share 2–3 websites whose look you like?";
    case 6: return "What exact date do you need it live by?";
    case 7: return "Could you share a budget range?";
    case 8: return "Who will buy and manage the hosting and domain?";
    case 9: return "How many rounds of changes are included, and who signs off?";
    case 10: return "How long should support last after launch, and what does it cover?";
    default: return `Could you say more about “${q}”?`;
  }
}

export function buildQuestions(
  items: Item[],
  gaps: Gap[],
  ctx: { hasMenu: boolean; isApp?: boolean; template?: TemplateId; byDecision?: Record<number, Status> },
): Question[] {
  const t = ctx.template ?? "website";
  const qs: Question[] = [];
  for (const i of items) {
    if (i.status !== "unclear" || i.decision === null || i.edited) continue;
    // Single-answer decisions that are already settled need no follow-up question.
    if (ctx.byDecision?.[i.decision] === "confirmed" && i.decision !== 3) continue;
    const d = templateDecision(t, i.decision);
    if (!d) continue;
    if (qs.some((q) => q.decision === i.decision && q.status === "unclear" && i.decision >= 11)) continue;
    const impact = IMPACT[d.category];
    qs.push({
      id: `q${i.id}`,
      text: d.askUnclear && (i.decision >= 11 || t !== "website") && ![3, 4].includes(i.decision) ? d.askUnclear : unclearQuestion(i),
      decision: i.decision,
      status: "unclear",
      impact,
      uncertainty: UNCERTAINTY.unclear,
      score: impact * UNCERTAINTY.unclear,
      category: d.category,
      basis: i.receipts.map((r) => `“${r.quote}”`).join(" · "),
      itemId: i.id,
    });
  }
  for (const g of gaps) {
    const d = templateDecision(t, g.decision);
    if (!d) continue;
    const impact = IMPACT[d.category];
    qs.push({
      id: `q${g.id}`,
      text: d.ask ?? missingQuestion(g.decision, ctx),
      decision: g.decision,
      status: "missing",
      impact,
      uncertainty: UNCERTAINTY.missing,
      score: impact * UNCERTAINTY.missing,
      category: d.category,
      basis: g.label,
    });
  }
  return rankQuestions(qs, t);
}

/** Priority = Impact × Uncertainty; ties: Scope › Time › Money › Content › Platform › Style, then checklist order. */
export function rankQuestions(qs: Question[], t: TemplateId = "website"): Question[] {
  const order = TEMPLATES[t].decisions.map((d) => d.id);
  return [...qs].sort(
    (a, b) =>
      b.score - a.score ||
      CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) ||
      order.indexOf(a.decision) - order.indexOf(b.decision),
  );
}
