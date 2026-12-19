// Scope-change tracker: compare a new client message with the brief that was agreed.
import type { Item, Review } from "./types";
import { normalise } from "./text";

export type ScopeKind = "new" | "changed" | "covered";
export interface ScopeRow {
  kind: ScopeKind;
  label: string;
  value: string;
  quote: string;
  was?: string;
}

/** Decisions with one answer: a different value is a change, not an addition. */
const SINGLE = new Set([1, 6, 7, 8, 9, 10, 11, 17]);

const k = (s: string) => normalise(s).norm.replace(/\b(a|an|the|our|my|page|pages|screen|screens)\b/g, "").replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();
const v = (i: Item) => i.edited?.value ?? i.value;
const same = (a: string, b: string) => {
  const x = k(a);
  const y = k(b);
  return x === y || (x.length > 2 && y.length > 2 && (x.includes(y) || y.includes(x)));
};

export function compareScope(signed: Review, next: Review): ScopeRow[] {
  const agreed = signed.allItems ?? signed.items;
  const rows: ScopeRow[] = [];
  for (const i of next.items) {
    if (i.decision === null) continue;
    const quote = i.receipts[0]?.quote ?? i.value;
    const prior = agreed.filter((a) => a.decision === i.decision);
    if (SINGLE.has(i.decision)) {
      const settled = prior.find((a) => a.status === "confirmed" || a.edited);
      if (settled && !same(v(settled), v(i))) rows.push({ kind: "changed", label: i.label, value: v(i), quote, was: v(settled) });
      else if (settled) rows.push({ kind: "covered", label: i.label, value: v(i), quote });
      else rows.push({ kind: "new", label: i.label, value: v(i), quote });
    } else if (prior.some((a) => same(v(a), v(i)) && !a.excluded)) {
      rows.push({ kind: "covered", label: i.label, value: v(i), quote });
    } else {
      rows.push({ kind: "new", label: i.label, value: v(i), quote, was: prior.find((a) => a.excluded && same(v(a), v(i))) ? "agreed as not in this version" : undefined });
    }
  }
  const order: Record<ScopeKind, number> = { new: 0, changed: 1, covered: 2 };
  return rows.sort((a, b) => order[a.kind] - order[b.kind]);
}

export function changeRequestText(title: string, rows: ScopeRow[]): string {
  const add = rows.filter((r) => r.kind === "new");
  const chg = rows.filter((r) => r.kind === "changed");
  const out = [`Change request — ${title}`, "", "Thanks for the update. Compared with the brief we agreed, these are outside the current scope:"];
  if (add.length) out.push("", "New:", ...add.map((r) => `- ${r.label}: “${r.quote}”`));
  if (chg.length) out.push("", "Changed:", ...chg.map((r) => `- ${r.label}: was ${r.was}, now “${r.quote}”`));
  out.push("", "I'll send a revised quote and timeline for these before starting on them.");
  return out.join("\n");
}

/** Client answer link: the questions travel in the URL hash, so nothing is stored on a server. */
export interface AnswerPack {
  t: string; // title
  l: "en" | "hinglish" | "hindi";
  q: { s: string; x: string }[]; // short decision name, question text
  k?: string; // synced-answers id (only when the server has cloud features on)
}

export function answerLink(origin: string, pack: AnswerPack): string {
  return `${origin}/answer#${encodeURIComponent(JSON.stringify(pack))}`;
}

export function readAnswerPack(hash: string): AnswerPack | null {
  try {
    const raw = hash.replace(/^#/, "");
    if (!raw) return null;
    const p = JSON.parse(decodeURIComponent(raw)) as AnswerPack;
    if (!p || typeof p.t !== "string" || !Array.isArray(p.q) || !p.q.length || p.q.length > 30) return null;
    if (!p.q.every((x) => x && typeof x.s === "string" && typeof x.x === "string" && x.x.length < 400)) return null;
    const k = typeof p.k === "string" && /^[A-Za-z0-9_-]{22,64}$/.test(p.k) ? p.k : undefined;
    return { t: p.t.slice(0, 120), l: p.l === "hinglish" || p.l === "hindi" ? p.l : "en", q: p.q, ...(k ? { k } : {}) };
  } catch {
    return null;
  }
}

/** The client's answers, as one reply the freelancer can paste into "Client replied?". */
export function answersText(pack: AnswerPack, answers: string[]): string {
  return pack.q
    .map((q, n) => ({ q, a: (answers[n] ?? "").trim() }))
    .filter((x) => x.a)
    .map((x) => `${x.q.s}: ${x.a.replace(/[.\s]+$/, "")}.`)
    .join("\n");
}
