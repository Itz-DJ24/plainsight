// Quote helper: turns the checked brief into priced line items with the user's own rates.
// Only Confirmed items are priced; Unclear ones become assumptions and Missing ones stay "to confirm".
import type { Item, Review } from "./types";
import { TEMPLATES } from "./templates";
import { capitalise } from "./text";

export interface Rates {
  base: number;
  page: number;
  feature: number;
  setup: number;
  supportMonth: number;
}

/** Example rates only — every user sets their own. */
export const DEFAULT_RATES: Rates = { base: 8000, page: 2000, feature: 3000, setup: 1500, supportMonth: 1000 };

export interface QuoteLine {
  label: string;
  qty: number;
  rate: number;
  amount: number;
  basis: string; // the client's words behind the line
}

export interface Quote {
  lines: QuoteLine[];
  total: number;
  terms: string[];
  assumptions: string[];
  notIncluded: string[];
  toConfirm: string[];
  budget: number | null;
  diff: number | null; // budget - total
}

const WORD_NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, twelve: 12, ek: 1, do: 2, teen: 3 };

export function parseNumber(s: string): number | null {
  const m = /(\d[\d,]*(?:\.\d+)?)/.exec(s);
  if (m) return Number(m[1].replace(/,/g, ""));
  const w = /\b(one|two|three|four|five|six|twelve|ek|do|teen)\b/i.exec(s);
  return w ? WORD_NUM[w[1].toLowerCase()] : null;
}

/** "₹25,000" → 25000, "1.5 lakh" → 150000, "60k" → 60000. */
export function parseMoney(s: string): number | null {
  const n = parseNumber(s);
  if (n === null) return null;
  if (/lakh|\bl\b/i.test(s)) return Math.round(n * 100000);
  if (/crore|\bcr\b/i.test(s)) return Math.round(n * 10000000);
  if (/\d\s?k\b|hazaa?r|hajar/i.test(s)) return Math.round(n * 1000);
  return n;
}

/** "3 months" → 3, "1 year" → 12, "6 weeks" → 2. */
export function parseMonths(s: string): number | null {
  const n = parseNumber(s);
  if (n === null) return null;
  if (/year|saal/i.test(s)) return n * 12;
  if (/week|hafte/i.test(s)) return Math.max(1, Math.ceil(n / 4));
  if (/day|din/i.test(s)) return 1;
  return n;
}

const ok = (i: Item) => (i.status === "confirmed" || Boolean(i.edited)) && !i.excluded;
const val = (i: Item) => i.edited?.value ?? i.value;
const q = (i: Item) => i.receipts.map((r) => `“${r.quote}”`).join(" · ");

export function buildQuote(r: Review, rates: Rates): Quote {
  const tpl = TEMPLATES[r.template ?? "website"] ?? TEMPLATES.website;
  const items = r.items;
  const lines: QuoteLine[] = [];
  const add = (label: string, qty: number, rate: number, basis: string) => {
    if (qty > 0) lines.push({ label, qty, rate, amount: qty * rate, basis });
  };

  const deliv = items.find((i) => i.decision === 1 && ok(i));
  add(`${tpl.name} — design & build`, 1, rates.base, deliv ? q(deliv) : "Project setup");

  const pageItems = items.filter((i) => i.decision === 2 && ok(i));
  const countItem = pageItems.find((i) => i.label === "Pages" && parseNumber(val(i)) !== null);
  const pageCount = countItem ? (parseNumber(val(countItem)) ?? 0) : pageItems.filter((i) => i.label === "Page").length;
  add(`Pages (${countItem ? val(countItem) : pageItems.filter((i) => i.label === "Page").map((i) => capitalise(val(i))).join(", ")})`, pageCount, rates.page, pageItems.map(q).join(" · "));

  // Work items: features plus template decisions that are real build work.
  const work = items.filter((i) => ok(i) && (i.decision === 3 || (i.decision !== null && [12, 18, 20].includes(i.decision))));
  for (const i of work) add(capitalise(val(i)), 1, rates.feature, q(i));

  const host = items.find((i) => i.decision === 8 && ok(i));
  if (host && /\b(you|please (?:arrange|buy|handle|set)|aap)\b/i.test(host.receipts.map((x) => x.quote).join(" "))) add("Hosting & domain setup", 1, rates.setup, q(host));

  const support = items.find((i) => i.decision === 10 && ok(i));
  const months = support ? parseMonths(val(support)) : null;
  if (support && months) add(`Support after launch (${val(support)})`, months, rates.supportMonth, q(support));

  const total = lines.reduce((s, l) => s + l.amount, 0);

  const terms: string[] = [];
  const dl = items.find((i) => i.decision === 6 && ok(i));
  if (dl) terms.push(`Delivery by ${val(dl)}.`);
  const rev = items.find((i) => i.decision === 9 && ok(i));
  if (rev) terms.push(`Includes ${val(rev)}.`);
  const assets = items.filter((i) => i.decision === 4 && ok(i) && i.label === "Asset from client");
  if (assets.length) terms.push(`Client provides: ${assets.map((i) => val(i)).join(", ")}.`);

  const assumptions = items
    .filter((i) => i.status === "unclear" && !i.edited && i.decision !== null)
    .map((i) => `${i.label}: ${q(i)} is not specific yet — priced on a standard assumption until the client confirms.`);
  const notIncluded = items.filter((i) => i.excluded).map((i) => `${capitalise(val(i))} (client said it can wait).`);
  const toConfirm = r.gaps.map((g) => g.label);

  const b = items.find((i) => i.decision === 7 && ok(i));
  const budget = b ? parseMoney(val(b)) : null;
  return { lines, total, terms, assumptions, notIncluded, toConfirm, budget, diff: budget === null ? null : budget - total };
}

export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function quoteText(r: Review, qt: Quote): string {
  const out: string[] = [`Quote — ${r.title}`, ""];
  qt.lines.forEach((l, k) => out.push(`${k + 1}. ${l.label}: ${l.qty > 1 ? `${l.qty} × ${inr(l.rate)} = ` : ""}${inr(l.amount)}`));
  out.push("", `Total: ${inr(qt.total)}`);
  if (qt.terms.length) out.push("", "Terms:", ...qt.terms.map((t) => `- ${t}`));
  if (qt.notIncluded.length) out.push("", "Not included in this quote:", ...qt.notIncluded.map((t) => `- ${t}`));
  if (qt.toConfirm.length) out.push("", "To confirm before work starts:", ...qt.toConfirm.map((t) => `- ${t}`));
  return out.join("\n");
}
