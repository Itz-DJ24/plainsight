// Template-specific decisions 11–20, found by rules with exact quotes.
// They run on every review so that switching template never needs a new request.
import type { Proposal } from "./types";
import { HEDGE, clauseAt, vagueWord } from "./rules";

interface ExtraRule {
  decision: number;
  label: string;
  find: RegExp; // what mentions the decision
  specific?: RegExp; // what makes it Confirmed (tested on the clause); missing → Unclear with `why`
  why?: string;
}

const COLOUR = "(?:blue|green|red|white|black|yellow|orange|purple|pink|brown|beige|gold|golden|silver|grey|gray|pastel|navy|maroon|teal|cream|lal|neela|hara|peela|kaala|safed)";

export const EXTRA_RULES: ExtraRule[] = [
  { decision: 11, label: "Platforms", find: /\b(android|ios|iphone|ipad|play ?store|app ?store|both platforms|cross[- ]platform)\b/gi },
  { decision: 12, label: "Accounts", find: /\b(log ?in|sign[- ]?up|sign[- ]?in|user accounts?|user profiles?|registration|register|otp)\b/gi },
  { decision: 13, label: "Brand name", find: /\b(brand name|tagline|slogan|(?:called|named)\s+["“']?[A-Z][\w&'’-]+(?:\s[A-Z][\w&'’-]+)?)/g },
  { decision: 14, label: "Colours", find: new RegExp(`\\b(colou?rs?|${COLOUR}(?:\\s+(?:and|&)\\s+${COLOUR})?|#[0-9a-f]{6})\\b`, "gi"), specific: new RegExp(`\\b${COLOUR}\\b|#[0-9a-f]{6}`, "i"), why: "Colours are mentioned, but none is named." },
  { decision: 15, label: "Files & usage", find: /\b(svg|png|pdf|eps|ai files?|vector|source files?|print|business cards?|social media|favicon|signage|packaging|letterhead)\b/gi },
  { decision: 16, label: "Rights", find: /\b(copyright|ownership|own the (?:rights|design|files|logo)|full rights|exclusive rights|transfer (?:of )?rights|source files)\b/gi },
  { decision: 17, label: "Catalogue", find: /\b((?:\d[\d,]*|a few|some|many|several|hundreds of|lots of)\s+(?:products|items|skus|designs|sarees|dresses|pieces)|catalog(?:ue)?)\b/gi, specific: /\b\d[\d,]*\s+(?:products|items|skus|designs|sarees|dresses|pieces)\b/i, why: "Products are mentioned, but not how many." },
  { decision: 18, label: "Payments", find: /\b(upi|razorpay|paytm|phonepe|stripe|cash on delivery|cod|card payments?|online payments?|payment gateway|pay online|payments?)\b/gi, specific: /\b(upi|razorpay|paytm|phonepe|stripe|cash on delivery|cod|cards?)\b/i, why: "Payments are mentioned, but not which methods." },
  { decision: 19, label: "Shipping", find: /\b(shipping|(?<!cash on )delivery|(?<!cash on )deliver|courier|shiprocket|delhivery|pan[- ]india|pincodes?|pick-?up)\b/gi, specific: /\b(pan[- ]india|all over india|across india|shiprocket|delhivery|courier|local(?:ly)?|within\s+\w+|only in\s+\w+|\d+\s?km|pick-?up)\b/i, why: "Delivery is mentioned, but not where or how." },
  { decision: 20, label: "Admin", find: /\b(admin(?: panel)?|dashboard|manage (?:orders|products|stock|inventory)|inventory|stock|order (?:management|tracking))\b/gi },
];

export function extrasExtract(text: string): Proposal[] {
  const out: Proposal[] = [];
  for (const rule of EXTRA_RULES) {
    const g = new RegExp(rule.find.source, rule.find.flags.includes("g") ? rule.find.flags : rule.find.flags + "g");
    const all = [...text.matchAll(g)];
    if (!all.length) continue;
    // Prefer the mention that settles the decision (e.g. a named method over a generic word).
    const m = all.find((x) => !rule.specific || rule.specific.test(clauseAt(text, x.index ?? 0).text)) ?? all[0];
    const c = clauseAt(text, m.index ?? 0);
    const hedged = HEDGE.test(c.text);
    const vague = vagueWord(m[0]);
    const specificMiss = rule.specific && !rule.specific.test(c.text);
    out.push({
      decision: rule.decision,
      label: rule.label,
      value: m[0].trim(),
      quote: c.text,
      hedged,
      why: specificMiss ? rule.why : vague ? `Vague word “${vague}”.` : undefined,
      source: "rules",
    });
  }
  return out;
}
