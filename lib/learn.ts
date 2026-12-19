// Learning from edits, kept in this browser. When you correct a value, Plainsight remembers
// "decision + old value → your value". Next time the same value comes up for the same decision,
// it offers your earlier correction. It never changes anything by itself.
import type { Item } from "./types";

export type Correction = { decision: number; from: string; to: string; quote?: string; at: string };

export const norm = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}₹]+/gu, " ").trim();

export function addTo(list: Correction[], c: Correction, cap = 200): Correction[] {
  if (!c.from.trim() || !c.to.trim() || norm(c.from) === norm(c.to)) return list;
  const rest = list.filter((x) => !(x.decision === c.decision && norm(x.from) === norm(c.from)));
  return [c, ...rest].slice(0, cap);
}

export function suggestFor(item: Item, list: Correction[]): Correction | undefined {
  if (item.edited || item.decision == null) return undefined;
  const v = norm(item.value ?? "");
  const q = norm(item.receipts?.[0]?.quote ?? "");
  if (!v && !q) return undefined;
  return list.find((c) => c.decision === item.decision && (norm(c.from) === v || (c.quote && norm(c.quote) === q)));
}
